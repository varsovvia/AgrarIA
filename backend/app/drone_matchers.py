"""Learned and structural matchers for agricultural aerial imagery.

Priority: LoFTR (dense) -> DISK+LightGlue (learned keypoints) -> SIFT (classical).
Also provides: ECC pre-alignment, line-based matching, tile-based matching,
and optional repetitiveness downweighting.
"""
from __future__ import annotations

from pathlib import Path
from typing import Any, List, Optional, Tuple

import cv2
import numpy as np

# Optional PyTorch / Kornia for LoFTR and LightGlue
try:
    import torch
    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False
    torch = None

try:
    import kornia as K
    import kornia.feature as KF
    KORNIA_AVAILABLE = True
except ImportError:
    KORNIA_AVAILABLE = False
    K = None
    KF = None

# LoFTR outdoor prefers images that divide by 8; we cap for memory
LOFTR_MAX_SIZE = 640
MIN_MATCHES_FOR_LOFTR = 8
MIN_MATCHES_FOR_RANSAC = 4


def _numpy_to_torch_grayscale(gray: np.ndarray, device: Any = None) -> Any:
    """(H,W) uint8 -> (1,1,H,W) float in [0,1] on device."""
    if not TORCH_AVAILABLE or K is None:
        return None
    t = torch.from_numpy(gray).float().div(255.0).unsqueeze(0).unsqueeze(0)
    if device is not None:
        t = t.to(device)
    return t


def match_loftr(
    gray1: np.ndarray,
    gray2: np.ndarray,
    max_size: int = LOFTR_MAX_SIZE,
) -> Tuple[Optional[np.ndarray], Optional[np.ndarray], str]:
    """Dense matching with LoFTR (outdoor). Returns (pts1, pts2, matcher_name) or (None, None, '')."""
    if not TORCH_AVAILABLE or not KORNIA_AVAILABLE:
        return None, None, ""
    h, w = gray1.shape[:2]
    # Resize to avoid OOM; keep aspect ratio, max edge = max_size
    scale = min(1.0, max_size / max(h, w))
    if scale < 1.0:
        nw, nh = int(w * scale), int(h * scale)
        # ensure divisible by 8 for LoFTR
        nw, nh = (nw // 8) * 8, (nh // 8) * 8
        gray1 = cv2.resize(gray1, (nw, nh), interpolation=cv2.INTER_AREA)
        gray2 = cv2.resize(gray2, (nw, nh), interpolation=cv2.INTER_AREA)
    try:
        device = "cuda" if torch.cuda.is_available() else "cpu"
        img0 = _numpy_to_torch_grayscale(gray1, device)
        img1 = _numpy_to_torch_grayscale(gray2, device)
        if img0 is None:
            return None, None, ""
        matcher = KF.LoFTR(pretrained="outdoor")
        matcher = matcher.to(device).eval()
        input_dict = {"image0": img0, "image1": img1}
        with torch.inference_mode():
            out = matcher(input_dict)
        kp0 = out["keypoints0"].cpu().numpy()
        kp1 = out["keypoints1"].cpu().numpy()
        if scale < 1.0 and (nw != w or nh != h):
            kp0[:, 0] *= w / nw
            kp0[:, 1] *= h / nh
            kp1[:, 0] *= w / nw
            kp1[:, 1] *= h / nh
        if kp0.shape[0] < MIN_MATCHES_FOR_LOFTR:
            return None, None, ""
        return kp0, kp1, "loftr"
    except Exception:
        return None, None, ""


def match_disk_lightglue(
    gray1: np.ndarray,
    gray2: np.ndarray,
    num_features: int = 2048,
) -> Tuple[Optional[np.ndarray], Optional[np.ndarray], str]:
    """Learned keypoints (DISK) + LightGlue. Returns (pts1, pts2, matcher_name) or (None, None, '')."""
    if not TORCH_AVAILABLE or not KORNIA_AVAILABLE:
        return None, None, ""
    try:
        device = "cuda" if torch.cuda.is_available() else "cpu"
        img0 = _numpy_to_torch_grayscale(gray1, device)
        img1 = _numpy_to_torch_grayscale(gray2, device)
        if img0 is None:
            return None, None, ""
        # DISK returns (keypoints, descriptors); LightGlueMatcher(descs1, descs2, lafs1, lafs2, hw1, hw2) -> idxs
        disk = KF.DISK.from_pretrained("depth").to(device).eval()
        lg_matcher = KF.LightGlueMatcher("disk").to(device).eval()
        inp = torch.cat([img0, img1], dim=0)
        hw1 = torch.tensor([gray1.shape[1], gray1.shape[0]], device=device, dtype=torch.long)
        hw2 = torch.tensor([gray2.shape[1], gray2.shape[0]], device=device, dtype=torch.long)
        with torch.inference_mode():
            features1, features2 = disk(inp, num_features, pad_if_not_divisible=True)
            kps1, descs1 = features1.keypoints, features1.descriptors
            kps2, descs2 = features2.keypoints, features2.descriptors
            lafs1 = KF.laf_from_center_scale_ori(kps1[None], torch.ones(1, len(kps1), 1, 1, device=device))
            lafs2 = KF.laf_from_center_scale_ori(kps2[None], torch.ones(1, len(kps2), 1, 1, device=device))
            _, idxs = lg_matcher(descs1, descs2, lafs1, lafs2, hw1=hw1, hw2=hw2)
        if idxs is None or idxs.shape[0] < MIN_MATCHES_FOR_RANSAC:
            return None, None, ""
        mkpts1 = kps1[idxs[:, 0]].cpu().numpy()
        mkpts2 = kps2[idxs[:, 1]].cpu().numpy()
        return mkpts1, mkpts2, "disk_lightglue"
    except Exception:
        return None, None, ""


def match_sift_classical(
    prep1: np.ndarray,
    prep2: np.ndarray,
    lowe_ratio: float = 0.8,
) -> Tuple[Optional[np.ndarray], Optional[np.ndarray], Optional[Any], Optional[Any], list]:
    """SIFT detect + BFMatcher + Lowe ratio. Returns (pts1, pts2, kp1, kp2, good_matches)."""
    try:
        det, _ = _create_detector()
        kp1, des1 = det.detectAndCompute(prep1, None)
        kp2, des2 = det.detectAndCompute(prep2, None)
    except Exception:
        return None, None, None, None, []
    if kp1 is None or kp2 is None or des1 is None or des2 is None or len(kp1) < 4 or len(kp2) < 4:
        return None, None, kp1, kp2, []
    matcher = cv2.BFMatcher(cv2.NORM_L2, crossCheck=False)
    raw = matcher.knnMatch(des1, des2, k=2)
    good = []
    for pair in raw:
        if len(pair) != 2:
            continue
        m, n = pair
        if m.distance < lowe_ratio * n.distance:
            good.append(m)
    if len(good) < MIN_MATCHES_FOR_RANSAC:
        return None, None, kp1, kp2, good
    pts1 = np.float32([kp1[m.queryIdx].pt for m in good]).reshape(-1, 2)
    pts2 = np.float32([kp2[m.trainIdx].pt for m in good]).reshape(-1, 2)
    return pts1, pts2, kp1, kp2, good


def _create_detector():
    try:
        return cv2.SIFT_create(contrastThreshold=0.02, edgeThreshold=6.0), "sift"
    except (cv2.error, AttributeError):
        return cv2.ORB_create(nfeatures=2000), "orb"


# --- ECC pre-alignment (Step 2) ---

def ecc_prealign(
    img1: np.ndarray,
    img2: np.ndarray,
    gray1: np.ndarray,
    gray2: np.ndarray,
    n_levels: int = 3,
    transform_type: str = "affine",
) -> Tuple[np.ndarray, np.ndarray, Optional[np.ndarray]]:
    """Warp img2/gray2 toward img1 using findTransformECC with pyramid. Returns (img1, warped_img2, H_2to1)."""
    h, w = gray1.shape[:2]
    criteria = (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 5000, 1e-6)
    if transform_type == "homography":
        warp_mode = cv2.MOTION_HOMOGRAPHY
        M = np.eye(3, dtype=np.float32)
    else:
        warp_mode = cv2.MOTION_AFFINE
        M = np.eye(2, 3, dtype=np.float32)
    for level in range(n_levels):
        scale = 2 ** (-(n_levels - 1 - level))
        wl, hl = int(w * scale), int(h * scale)
        if wl < 50 or hl < 50:
            break
        g1 = cv2.resize(gray1, (wl, hl))
        g2 = cv2.resize(gray2, (wl, hl))
        try:
            _, M = cv2.findTransformECC(g1, g2, M, warp_mode, criteria, inputMask=None, gaussFiltSize=5)
        except cv2.error:
            break
    if warp_mode == cv2.MOTION_HOMOGRAPHY:
        H = M
    else:
        H = np.eye(3, dtype=np.float32)
        H[:2, :] = M
    warped_gray = cv2.warpPerspective(gray2, H, (w, h), flags=cv2.INTER_LINEAR)
    warped_img2 = cv2.warpPerspective(img2, H, (w, h), flags=cv2.INTER_LINEAR)
    return gray1.copy(), warped_gray, H


# --- Line / boundary matching (Step 3) ---

def detect_lines_lsd(gray: np.ndarray) -> np.ndarray:
    """LSD lines: (N,4) with x1,y1,x2,y2."""
    lsd = cv2.createLineSegmentDetector(0)
    lines, _, _, _ = lsd.detect(gray)
    if lines is None or len(lines) == 0:
        return np.zeros((0, 4), dtype=np.float32)
    return lines.reshape(-1, 4).astype(np.float32)


def line_intersections(lines: np.ndarray, min_angle_deg: float = 15.0) -> np.ndarray:
    """Compute intersections of line pairs that are not nearly parallel. Returns (M,2) points."""
    pts = []
    n = len(lines)
    for i in range(n):
        x1, y1, x2, y2 = lines[i]
        v1 = np.array([x2 - x1, y2 - y1], dtype=np.float64)
        n1 = np.linalg.norm(v1)
        if n1 < 1e-6:
            continue
        v1 /= n1
        for j in range(i + 1, n):
            x3, y3, x4, y4 = lines[j]
            v2 = np.array([x4 - x3, y4 - y3], dtype=np.float64)
            n2 = np.linalg.norm(v2)
            if n2 < 1e-6:
                continue
            v2 /= n2
            if abs(np.dot(v1, v2)) > np.cos(np.radians(90 - min_angle_deg)):
                continue
            # intersect segment (x1,y1)-(x2,y2) with (x3,y3)-(x4,y4)
            den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
            if abs(den) < 1e-10:
                continue
            px = ((x1 * y2 - y1 * x2) * (x3 - x4) - (x1 - x2) * (x3 * y4 - y3 * x4)) / den
            py = ((x1 * y2 - y1 * x2) * (y3 - y4) - (y1 - y2) * (x3 * y4 - y3 * x4)) / den
            pts.append([px, py])
    return np.array(pts, dtype=np.float32) if pts else np.zeros((0, 2), dtype=np.float32)


def match_lines_intersections(
    gray1: np.ndarray,
    gray2: np.ndarray,
    prep1: np.ndarray,
    prep2: np.ndarray,
) -> Tuple[Optional[np.ndarray], Optional[np.ndarray], Optional[np.ndarray]]:
    """Detect LSD lines, compute intersections, match via descriptors at intersections. Returns (pts1, pts2, H_init) or (None, None, None)."""
    lines1 = detect_lines_lsd(prep1)
    lines2 = detect_lines_lsd(prep2)
    pts1 = line_intersections(lines1)
    pts2 = line_intersections(lines2)
    h, w = gray1.shape[:2]
    # Keep points inside image
    pts1 = pts1[(pts1[:, 0] >= 0) & (pts1[:, 0] < w) & (pts1[:, 1] >= 0) & (pts1[:, 1] < h)]
    pts2 = pts2[(pts2[:, 0] >= 0) & (pts2[:, 0] < w) & (pts2[:, 1] >= 0) & (pts2[:, 1] < h)]
    if len(pts1) < 4 or len(pts2) < 4:
        return None, None, None
    det, _ = _create_detector()
    kp1 = [cv2.KeyPoint(float(x), float(y), 10.0) for x, y in pts1]
    kp2 = [cv2.KeyPoint(float(x), float(y), 10.0) for x, y in pts2]
    kp1, des1 = det.compute(prep1, kp1)
    kp2, des2 = det.compute(prep2, kp2)
    if des1 is None or des2 is None or len(des1) < 4 or len(des2) < 4:
        return None, None, None
    matcher = cv2.BFMatcher(cv2.NORM_L2, crossCheck=False)
    raw = matcher.knnMatch(des1, des2, k=2)
    good = []
    for pair in raw:
        if len(pair) != 2:
            continue
        m, n = pair
        if m.distance < 0.8 * n.distance:
            good.append(m)
    if len(good) < 4:
        return None, None, None
    src_pts = np.float32([kp1[m.queryIdx].pt for m in good]).reshape(-1, 1, 2)
    dst_pts = np.float32([kp2[m.trainIdx].pt for m in good]).reshape(-1, 1, 2)
    H, _ = cv2.findHomography(dst_pts, src_pts, cv2.RANSAC, 10.0)
    return (
        np.float32([kp1[m.queryIdx].pt for m in good]).reshape(-1, 2),
        np.float32([kp2[m.trainIdx].pt for m in good]).reshape(-1, 2),
        H,
    )


# --- Tile-based matching (Step 4) ---

def match_tile_grid(
    prep1: np.ndarray,
    prep2: np.ndarray,
    grid: Tuple[int, int] = (4, 4),
    min_inliers_per_tile: int = 4,
    ransac_thresh: float = 10.0,
) -> Tuple[Optional[np.ndarray], Optional[np.ndarray]]:
    """Divide images into grid; match per tile; keep tiles with locally consistent H; aggregate inliers. Returns (pts1, pts2)."""
    h, w = prep1.shape[:2]
    ny, nx = grid
    tw, th = w // nx, h // ny
    all_pts1, all_pts2 = [], []
    det, _ = _create_detector()
    matcher = cv2.BFMatcher(cv2.NORM_L2, crossCheck=False)
    for iy in range(ny):
        for ix in range(nx):
            x0, y0 = ix * tw, iy * th
            x1, y1 = min(x0 + tw, w), min(y0 + th, h)
            if x1 - x0 < 50 or y1 - y0 < 50:
                continue
            tile1 = prep1[y0:y1, x0:x1]
            tile2 = prep2[y0:y1, x0:x1]
            kp1, des1 = det.detectAndCompute(tile1, None)
            kp2, des2 = det.detectAndCompute(tile2, None)
            if kp1 is None or kp2 is None or des1 is None or des2 is None or len(kp1) < 4 or len(kp2) < 4:
                continue
            for k in kp1:
                k.pt = (k.pt[0] + x0, k.pt[1] + y0)
            for k in kp2:
                k.pt = (k.pt[0] + x0, k.pt[1] + y0)
            raw = matcher.knnMatch(des1, des2, k=2)
            good = []
            for pair in raw:
                if len(pair) != 2:
                    continue
                m, n = pair
                if m.distance < 0.8 * n.distance:
                    good.append(m)
            if len(good) < min_inliers_per_tile:
                continue
            src_pts = np.float32([kp1[m.queryIdx].pt for m in good]).reshape(-1, 1, 2)
            dst_pts = np.float32([kp2[m.trainIdx].pt for m in good]).reshape(-1, 1, 2)
            H, inlier_mask = cv2.findHomography(dst_pts, src_pts, cv2.RANSAC, ransac_thresh)
            if H is None or inlier_mask is None:
                continue
            inliers = inlier_mask.ravel() > 0
            if np.sum(inliers) < min_inliers_per_tile:
                continue
            for idx in np.where(inliers)[0]:
                all_pts1.append(kp1[good[idx].queryIdx].pt)
                all_pts2.append(kp2[good[idx].trainIdx].pt)
    if len(all_pts1) < MIN_MATCHES_FOR_RANSAC:
        return None, None
    return np.array(all_pts1, dtype=np.float32), np.array(all_pts2, dtype=np.float32)


# --- Repetitiveness downweight (Step 5) ---

def local_repetitiveness(gray: np.ndarray, block: int = 32) -> np.ndarray:
    """Per-block entropy (lower = more repetitive). Shape (H,W) float."""
    h, w = gray.shape[:2]
    out = np.zeros((h, w), dtype=np.float32)
    for y in range(0, h - block + 1, max(1, block // 2)):
        for x in range(0, w - block + 1, max(1, block // 2)):
            patch = gray[y : y + block, x : x + block]
            hist, _ = np.histogram(patch.ravel(), bins=32, range=(0, 256))
            hist = hist.astype(np.float32) + 1e-6
            hist /= hist.sum()
            ent = -np.sum(hist * np.log2(hist))
            out[y : y + block, x : x + block] = np.maximum(out[y : y + block, x : x + block], ent)
    return out


def filter_matches_by_repetitiveness(
    pts1: np.ndarray,
    pts2: np.ndarray,
    weight_map1: np.ndarray,
    weight_map2: np.ndarray,
    percentile_keep: float = 50.0,
) -> Tuple[np.ndarray, np.ndarray]:
    """Keep only matches in less repetitive regions (higher entropy). Returns (pts1, pts2) same length."""
    if len(pts1) < MIN_MATCHES_FOR_RANSAC:
        return pts1, pts2
    h1, w1 = weight_map1.shape[:2]
    h2, w2 = weight_map2.shape[:2]

    def safe_score(weight_map: np.ndarray, h: int, w: int, p: np.ndarray) -> float:
        y = min(max(0, int(round(p[1]))), h - 1)
        x = min(max(0, int(round(p[0]))), w - 1)
        return float(weight_map[y, x])

    scores1 = np.array([safe_score(weight_map1, h1, w1, p) for p in pts1], dtype=np.float32)
    scores2 = np.array([safe_score(weight_map2, h2, w2, p) for p in pts2], dtype=np.float32)
    scores = (scores1 + scores2) / 2.0
    thresh = np.percentile(scores, percentile_keep)
    keep = scores >= thresh
    if np.sum(keep) < MIN_MATCHES_FOR_RANSAC:
        return pts1, pts2
    return pts1[keep], pts2[keep]


def match_weighted_by_repetitiveness(
    prep1: np.ndarray,
    prep2: np.ndarray,
    weight_map1: np.ndarray,
    weight_map2: np.ndarray,
    percentile_keep: float = 50.0,
) -> Tuple[Optional[np.ndarray], Optional[np.ndarray]]:
    """SIFT match then keep only keypoints in less repetitive regions. Returns (pts1, pts2)."""
    pts1, pts2, _, _, good = match_sift_classical(prep1, prep2)
    if pts1 is None or len(good) < MIN_MATCHES_FOR_RANSAC:
        return None, None
    return filter_matches_by_repetitiveness(pts1, pts2, weight_map1, weight_map2, percentile_keep)
