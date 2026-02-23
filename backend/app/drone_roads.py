"""Road segmentation for drone matching: produce masks so feature detection focuses on roads/paths.

Mask is validated: single-channel (H,W), uint8, values 0 or 255, same size as image.
If mask coverage > MAX_MASK_COVERAGE (default 20%), the mask is rejected as too broad for "roads".

Weights: Set ROAD_MODEL_WEIGHTS to a path to a .pth/.pt checkpoint for a road-specific model
(e.g. aerial road segmentation). If unset, torchvision DeepLabV3 (COCO/VOC) is used — that model
is generic and often does not isolate roads well; for real road isolation you must provide
a road-specific checkpoint (e.g. trained on aerial/road datasets).
"""
from pathlib import Path
from typing import Any, Optional, Tuple

import cv2
import numpy as np

# Optional PyTorch; if missing, get_road_masks returns (None, None) and pipeline uses unmasked detection
try:
    import torch
    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False
    torch = None

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DRONE_DIR = DATA_DIR / "drone"

# Pluggable checkpoint: path to .pth or .pt for road-specific model. If None, use torchvision default (generic).
ROAD_MODEL_WEIGHTS: Optional[str] = None
# Backward compatibility
ROAD_MODEL_PATH: Optional[str] = None

ROAD_SEG_INPUT_SIZE = 512
# Probability threshold: higher = stricter. Aim for mask coverage ~1–10%. 0.6–0.8 typical.
ROAD_PROB_THRESHOLD = 0.7
# Reject mask if coverage > this (too broad for "roads")
MAX_MASK_COVERAGE = 0.20
# Discard components smaller than this fraction of image area
ROAD_MIN_AREA_RATIO = 0.0005
# Edge band: dilation in pixels (3–7). Distinctive keypoints on road boundaries.
ROAD_EDGE_BAND_DILATE = 5
MORPH_OPEN_KSIZE = (5, 5)
MORPH_CLOSE_KSIZE = (7, 7)

# DeepLabV3 (COCO/VOC): class index for "road". Generic models may not have a true road class; use a road-specific model via ROAD_MODEL_WEIGHTS.
ROAD_CLASS_INDEX = 0

_road_model = None
_road_device = None


def _get_device():
    global _road_device
    if _road_device is not None:
        return _road_device
    if not TORCH_AVAILABLE:
        return None
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    _road_device = dev
    return _road_device


def _weights_path() -> Optional[Path]:
    p = ROAD_MODEL_WEIGHTS or ROAD_MODEL_PATH
    if not p:
        return None
    path = Path(p)
    return path if path.exists() else None


def _load_model():
    """Lazy-load segmentation model; eval mode. Load ROAD_MODEL_WEIGHTS if set."""
    global _road_model
    if _road_model is not None:
        return _road_model
    if not TORCH_AVAILABLE:
        return None
    try:
        from torchvision.models.segmentation import deeplabv3_resnet50
        model = deeplabv3_resnet50(weights="DEFAULT")
        device = _get_device()
        model = model.to(device)
        model.eval()
        wpath = _weights_path()
        if wpath is not None:
            state = torch.load(str(wpath), map_location=device)
            if isinstance(state, dict) and "state_dict" in state:
                model.load_state_dict(state["state_dict"], strict=False)
            else:
                model.load_state_dict(state, strict=False)
        _road_model = model
        return _road_model
    except Exception:
        return None


def _preprocess_for_model(img_bgr: np.ndarray) -> Tuple[Any, int, int]:
    """Resize, BGR->RGB, normalize; return tensor and original H, W."""
    from torchvision import transforms
    h, w = img_bgr.shape[:2]
    rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    resized = cv2.resize(rgb, (ROAD_SEG_INPUT_SIZE, ROAD_SEG_INPUT_SIZE), interpolation=cv2.INTER_LINEAR)
    transform = transforms.Compose([
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    tensor = transform(resized).unsqueeze(0)
    return tensor, h, w


def _model_output_to_road_probability(logits: np.ndarray) -> np.ndarray:
    """Convert model logits to road-class probability map at model resolution.

    DeepLabV3 returns logits of shape (C, H, W). We use softmax over the class dimension:
    prob[c] = exp(logits[c]) / sum_c(exp(logits[c])). Then we take the road-class channel.
    (For a sigmoid single-class model you would use prob = 1 / (1 + exp(-logits)).)
    """
    # logits shape: (C, H, W)
    logits = np.asarray(logits, dtype=np.float64)
    max_log = np.max(logits, axis=0, keepdims=True)
    exp_logits = np.exp(logits - max_log)
    probs = exp_logits / (np.sum(exp_logits, axis=0, keepdims=True) + 1e-12)
    channel = min(ROAD_CLASS_INDEX, probs.shape[0] - 1)
    return probs[channel]  # (H, W)


def _postprocess_mask(prob_at_orig_res: np.ndarray, threshold: float) -> np.ndarray:
    """Binary mask from probability: threshold, open (remove texture), close (connect roads), remove small components.
    prob_at_orig_res: (H, W) float in [0,1]. Returns uint8 0/255 mask (H, W).
    """
    binary = (np.where(prob_at_orig_res >= threshold, 255, 0)).astype(np.uint8)
    # Open first: remove small blobs / vegetation texture
    kernel_open = np.ones(MORPH_OPEN_KSIZE, np.uint8)
    binary = cv2.morphologyEx(binary, cv2.MORPH_OPEN, kernel_open)
    # Close: connect road segments
    kernel_close = np.ones(MORPH_CLOSE_KSIZE, np.uint8)
    binary = cv2.morphologyEx(binary, cv2.MORPH_CLOSE, kernel_close)
    # Remove tiny components by area
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(binary, connectivity=8)
    h, w = binary.shape[:2]
    min_area = int(h * w * ROAD_MIN_AREA_RATIO)
    out = np.zeros_like(binary)
    for i in range(1, num_labels):
        if stats[i, cv2.CC_STAT_AREA] >= min_area:
            out[labels == i] = 255
    return out


def _validate_mask(mask: np.ndarray, h: int, w: int) -> Tuple[bool, float, int]:
    """Ensure mask is (H,W), uint8, 0/255 only, same size as image. Return (ok, coverage, num_components)."""
    if mask is None or mask.ndim != 2:
        return False, 0.0, 0
    if mask.shape[0] != h or mask.shape[1] != w:
        return False, 0.0, 0
    if mask.dtype != np.uint8:
        return False, 0.0, 0
    # Force binary: only 0 and 255
    binary = np.where(mask > 0, 255, 0).astype(np.uint8)
    coverage = float(np.mean(binary > 0))
    num_labels, _, _, _ = cv2.connectedComponentsWithStats(binary, connectivity=8)
    num_components = max(0, num_labels - 1)
    return True, coverage, num_components


def _edge_band_mask(road_mask: np.ndarray) -> np.ndarray:
    """Edges of road mask + dilation (3–7 px) to get distinctive keypoints on road boundaries."""
    edges = cv2.Canny(road_mask, 50, 150)
    kernel = np.ones((ROAD_EDGE_BAND_DILATE, ROAD_EDGE_BAND_DILATE), np.uint8)
    band = cv2.dilate(edges, kernel)
    road_dilated = cv2.dilate(road_mask, kernel)
    band = cv2.bitwise_and(band, road_dilated)
    return band


def _save_debug_outputs(
    img_bgr: np.ndarray,
    road_mask: np.ndarray,
    prob_hw: np.ndarray,
    suffix: str,
) -> None:
    """Save binary road_mask, probability heatmap, and overlay. Print coverage and num components."""
    DRONE_DIR.mkdir(parents=True, exist_ok=True)
    h, w = img_bgr.shape[:2]
    ok, coverage, num_components = _validate_mask(road_mask, h, w)
    # Ensure mask is strict 0/255
    mask_u8 = np.where(road_mask > 0, 255, 0).astype(np.uint8)

    cv2.imwrite(str(DRONE_DIR / f"road_mask{suffix}.png"), mask_u8)

    # Probability heatmap: [0,1] -> jet colormap
    prob_vis = (np.clip(prob_hw, 0, 1) * 255).astype(np.uint8)
    heatmap = cv2.applyColorMap(prob_vis, cv2.COLORMAP_JET)
    cv2.imwrite(str(DRONE_DIR / f"heatmap{suffix}.png"), heatmap)

    overlay = img_bgr.copy()
    overlay[mask_u8 > 0] = (
        overlay[mask_u8 > 0].astype(np.float32) * 0.6
        + np.array([0, 0, 255], dtype=np.float32) * 0.4
    ).astype(np.uint8)
    cv2.imwrite(str(DRONE_DIR / f"overlay{suffix}.png"), overlay)

    print(f"[drone_roads] {suffix}: mask_coverage={coverage:.2%} (>0.20 => too broad), num_components={num_components}")


def get_road_masks(
    img_bgr: np.ndarray,
    result_id: Optional[str] = None,
    image_index: Optional[int] = None,
) -> Tuple[Optional[np.ndarray], Optional[np.ndarray]]:
    """Compute road mask and road-edge band (uint8 0/255) at input image size.

    - Model output is logits; we apply softmax over classes and take the road channel.
    - Probability is resized to original (h, w) before thresholding.
    - Mask is validated: (H,W), uint8, 0/255. If coverage > MAX_MASK_COVERAGE, returns (None, None).
    - Debug: when result_id and image_index are set, saves road_mask, heatmap, overlay and prints diagnostics.

    Returns (road_mask, road_edge_band_mask). Either may be None. Pipeline should use only these
    (prefer edge band) in detectAndCompute(mask=...).
    """
    if not TORCH_AVAILABLE:
        return None, None
    model = _load_model()
    if model is None:
        return None, None
    try:
        tensor, h, w = _preprocess_for_model(img_bgr)
        device = _get_device()
        tensor = tensor.to(device)
        with torch.no_grad():
            out = model(tensor)
        # Model returns logits (C, H_model, W_model). Convert to probability with softmax.
        logits = out["out"].cpu().numpy()[0]  # (C, H, W)
        prob_model_res = _model_output_to_road_probability(logits)  # (H_model, W_model)
        # Resize probability back to original resolution before thresholding
        prob_hw = cv2.resize(
            prob_model_res.astype(np.float32),
            (w, h),
            interpolation=cv2.INTER_LINEAR,
        )
        prob_hw = np.clip(prob_hw, 0.0, 1.0)

        road_mask = _postprocess_mask(prob_hw, ROAD_PROB_THRESHOLD)
        road_mask = np.where(road_mask > 0, 255, 0).astype(np.uint8)

        ok, coverage, num_components = _validate_mask(road_mask, h, w)
        if not ok:
            return None, None
        suffix = f"{image_index}_{result_id}" if (result_id is not None and image_index is not None) else None
        if suffix is not None:
            _save_debug_outputs(img_bgr, road_mask, prob_hw, suffix)
        if coverage > MAX_MASK_COVERAGE:
            print(f"[drone_roads] mask coverage {coverage:.2%} > {MAX_MASK_COVERAGE:.0%} (too broad for roads); rejecting")
            return None, None
        if coverage < 0.001:
            return None, None

        road_edge_band_mask = _edge_band_mask(road_mask)
        if road_edge_band_mask.sum() < 100:
            return road_mask, road_mask
        return road_mask, road_edge_band_mask
    except Exception:
        return None, None


def save_road_debug_images(
    img1: np.ndarray,
    img2: np.ndarray,
    road_mask1: Optional[np.ndarray],
    road_mask2: Optional[np.ndarray],
    edge_band1: Optional[np.ndarray],
    edge_band2: Optional[np.ndarray],
    result_id: str,
) -> None:
    """Save road_mask and overlay per image (binary mask + overlay). Edge band saved when present.
    Primary debug outputs (road_mask, heatmap, overlay) are written by get_road_masks when called with result_id and image_index.
    """
    DRONE_DIR.mkdir(parents=True, exist_ok=True)
    for i, (img, rmask, emask) in enumerate(
        [(img1, road_mask1, edge_band1), (img2, road_mask2, edge_band2)]
    ):
        suffix = f"{i + 1}_{result_id}"
        if rmask is not None:
            m = np.where(rmask > 0, 255, 0).astype(np.uint8)
            cv2.imwrite(str(DRONE_DIR / f"road_mask{suffix}.png"), m)
        if emask is not None:
            cv2.imwrite(str(DRONE_DIR / f"road_edge{suffix}.png"), np.where(emask > 0, 255, 0).astype(np.uint8))
        overlay = img.copy()
        if rmask is not None:
            overlay[rmask > 0] = overlay[rmask > 0].astype(np.float32) * 0.6 + np.array([0, 0, 255], dtype=np.float32) * 0.4
        overlay = overlay.astype(np.uint8)
        cv2.imwrite(str(DRONE_DIR / f"overlay{suffix}.png"), overlay)
