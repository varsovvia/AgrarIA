"""Image matching pipeline for agricultural aerial imagery (no road-only constraint).

Matching strategy (configurable):
  1. Learned/dense: LoFTR (preferred) -> DISK+LightGlue -> SIFT classical.
  2. Optional ECC pre-alignment (findTransformECC, pyramid) before matching.
  3. Optional line/boundary matches (LSD, line intersections) merged into point set.
  4. Optional tile-based matching (grid, per-tile RANSAC) merged into point set.
  5. Optional repetitiveness penalty (entropy-based filter on match set).

Road segmentation is DISABLED by default (USE_ROAD_MASKS = False). Same RANSAC
homography and I/O/visualization layout as before. Result includes matches_count,
inlier_ratio, matcher_name, and optional comparison image (SIFT vs LoFTR/learned).
"""
from pathlib import Path
from typing import Any, Optional, Tuple

import cv2
import numpy as np

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DRONE_DIR = DATA_DIR / "drone"
MAX_WIDTH = 1024

# Preprocessing
CLAHE_CLIP_LIMIT = 2.0
CLAHE_GRID_SIZE = (8, 8)
GAUSSIAN_KSIZE = (3, 3)  # light blur

# SIFT (or ORB fallback): more features, lower contrast threshold for more keypoints
SIFT_CONTRAST_THRESHOLD = 0.02  # lower = more keypoints in low-contrast areas (e.g. soil)
SIFT_EDGE_THRESHOLD = 6.0       # lower = more keypoints along edges
SIFT_N_FEATURES = 0             # 0 = no limit
ORB_N_FEATURES = 2000           # fallback when SIFT not available

# Matching: Lowe's ratio test (0.75--0.8); 0.8 = less restrictive, more matches
LOWE_RATIO_THRESH = 0.8

# Geometric verification: minimum inliers to accept homography / show overlay
MIN_INLIERS_FOR_DISCREPANCY = 10
# RANSAC reprojection threshold (pixels); higher = more inliers, less strict
RANSAC_REPROJ_THRESHOLD = 10.0
# If masked detection yields fewer keypoints than this, fall back to full-image detection
MIN_KEYPOINTS_TO_KEEP_MASK = 40

# Road-only masking is DISABLED: roads are not stable in agricultural aerial imagery and harm matching.
# Set to True only if explicitly re-enabling road-based masks.
USE_ROAD_MASKS = False

# Learned/dense matching: try LoFTR first, then DISK+LightGlue, then SIFT (priority order).
USE_LEARNED_MATCHER = True
# Optional coarse alignment before matching (findTransformECC, pyramid).
USE_ECC_PREALIGN = False
# Optional: add line-boundary matches (LSD, line intersections) to the point match set.
USE_LINE_MATCHING = False
# Optional: add tile-based matches (grid, per-tile RANSAC) to the point match set.
USE_TILE_MATCHING = False
# Optional: downweight matches in highly repetitive regions (entropy-based).
USE_REPETITIVENESS_PENALTY = False
# Save comparison image: SIFT vs LoFTR/learned inliers (two panels).
SAVE_SIFT_VS_LEARNED_COMPARISON = True


def _resize_max_width(img: np.ndarray, max_width: int = MAX_WIDTH) -> np.ndarray:
    h, w = img.shape[:2]
    if w <= max_width:
        return img
    scale = max_width / float(w)
    new_size = (max_width, int(h * scale))
    return cv2.resize(img, new_size, interpolation=cv2.INTER_AREA)


def _preprocess_for_matching(gray: np.ndarray) -> np.ndarray:
    """Grayscale preprocessing: CLAHE + optional light Gaussian blur to reduce noise."""
    clahe = cv2.createCLAHE(clipLimit=CLAHE_CLIP_LIMIT, tileGridSize=CLAHE_GRID_SIZE)
    out = clahe.apply(gray)
    out = cv2.GaussianBlur(out, GAUSSIAN_KSIZE, 0)
    return out


def _create_detector():
    """SIFT if available (better for illumination/scale); else ORB with relaxed params."""
    try:
        return cv2.SIFT_create(
            nFeatures=SIFT_N_FEATURES,
            contrastThreshold=SIFT_CONTRAST_THRESHOLD,
            edgeThreshold=SIFT_EDGE_THRESHOLD,
        ), "sift"
    except (cv2.error, AttributeError):
        orb = cv2.ORB_create(nfeatures=ORB_N_FEATURES)
        return orb, "orb"


def _compute_discrepancy_overlay(
    img1: np.ndarray,
    img2: np.ndarray,
    kp1,
    kp2,
    matches,
    result_id: str,
    homography: Optional[np.ndarray] = None,
) -> Optional[Path]:
    """Warp second image to first and highlight largest discrepancies in red.

    Uses homography if provided (from RANSAC in run_pipeline); otherwise estimates
    from matches so the overlay is always produced when we have enough inliers.
    """
    if len(matches) < MIN_INLIERS_FOR_DISCREPANCY:
        return None
    H = homography
    if H is None:
        src_pts = np.float32([kp1[m.queryIdx].pt for m in matches]).reshape(-1, 1, 2)
        dst_pts = np.float32([kp2[m.trainIdx].pt for m in matches]).reshape(-1, 1, 2)
        H, _ = cv2.findHomography(dst_pts, src_pts, cv2.RANSAC, RANSAC_REPROJ_THRESHOLD)
    if H is None:
        return None
    h, w = img1.shape[:2]
    warped2 = cv2.warpPerspective(img2, H, (w, h))
    diff = cv2.absdiff(img1, warped2)
    diff_gray = cv2.cvtColor(diff, cv2.COLOR_BGR2GRAY)
    norm = cv2.normalize(diff_gray, None, 0, 255, cv2.NORM_MINMAX)

    # Map discrepancy magnitude to red opacity (higher diff = more opaque red).
    alpha = norm.astype(np.float32) / 255.0
    # Ignore very small differences to avoid full-image tint.
    alpha[alpha < 0.15] = 0.0
    alpha_3 = alpha[..., None]

    base = img1.astype(np.float32)
    red_overlay = np.zeros_like(base)
    red_overlay[..., 2] = 255.0  # red channel in BGR

    blended = base * (1.0 - alpha_3) + red_overlay * alpha_3
    overlay = blended.astype(np.uint8)

    diff_path = DRONE_DIR / f"diff_{result_id}.png"
    cv2.imwrite(str(diff_path), overlay)
    return diff_path


def _save_keypoint_images(
    img1: np.ndarray,
    img2: np.ndarray,
    kp1,
    kp2,
    result_id: str,
) -> Tuple[Path, Path]:
    """Draw keypoints on both images and save; return paths."""
    out1 = cv2.drawKeypoints(img1, kp1, None, color=(0, 255, 0), flags=cv2.DRAW_MATCHES_FLAGS_DRAW_RICH_KEYPOINTS)
    out2 = cv2.drawKeypoints(img2, kp2, None, color=(0, 255, 0), flags=cv2.DRAW_MATCHES_FLAGS_DRAW_RICH_KEYPOINTS)
    p1 = DRONE_DIR / f"kp1_{result_id}.png"
    p2 = DRONE_DIR / f"kp2_{result_id}.png"
    cv2.imwrite(str(p1), out1)
    cv2.imwrite(str(p2), out2)
    return p1, p2


def run_pipeline(image_t1, image_t2, result_id: str) -> dict[str, Any]:
    """Run SIFT (or ORB) matching with preprocessing and RANSAC geometric verification.

    Returns a dict: matches_path, matches_count, diff_path, overlay_1_path, overlay_2_path,
    road_mask_1_path, road_mask_2_path, keypoints_1_path, keypoints_2_path (optional keys when files exist).
    """
    DRONE_DIR.mkdir(parents=True, exist_ok=True)
    result: dict[str, Any] = {
        "matches_path": None,
        "matches_count": 0,
        "inlier_ratio": None,
        "matcher_name": None,
        "comparison_path": None,
        "diff_path": None,
        "overlay_1_path": None,
        "overlay_2_path": None,
        "road_mask_1_path": None,
        "road_mask_2_path": None,
        "keypoints_1_path": None,
        "keypoints_2_path": None,
    }

    raw1 = np.frombuffer(image_t1.file.read(), np.uint8)
    raw2 = np.frombuffer(image_t2.file.read(), np.uint8)
    img1 = cv2.imdecode(raw1, cv2.IMREAD_COLOR)
    img2 = cv2.imdecode(raw2, cv2.IMREAD_COLOR)
    if img1 is None or img2 is None:
        raise ValueError("Could not decode images")

    img1 = _resize_max_width(img1)
    img2 = _resize_max_width(img2)

    gray1 = cv2.cvtColor(img1, cv2.COLOR_BGR2GRAY)
    gray2 = cv2.cvtColor(img2, cv2.COLOR_BGR2GRAY)

    # Preprocessing: CLAHE + light blur to reduce illumination differences and noise
    prep1 = _preprocess_for_matching(gray1)
    prep2 = _preprocess_for_matching(gray2)

    # Optional: coarse ECC pre-alignment (warp image 2 toward image 1) before matching
    match_gray1, match_gray2 = gray1, gray2
    match_prep1, match_prep2 = prep1, prep2
    H_ecc_2to1 = None
    if USE_ECC_PREALIGN:
        try:
            from app.drone_matchers import ecc_prealign
            match_gray1, match_gray2, H_ecc_2to1 = ecc_prealign(
                img1, img2, gray1, gray2, n_levels=3, transform_type="affine"
            )
            match_prep2 = _preprocess_for_matching(match_gray2)
        except Exception:
            pass

    # Road-only masking is DISABLED by default (USE_ROAD_MASKS = False).
    mask1 = None
    mask2 = None
    if USE_ROAD_MASKS:
        try:
            from app.drone_roads import get_road_masks, save_road_debug_images
            road_mask1, edge_band1 = get_road_masks(img1, result_id=result_id, image_index=1)
            road_mask2, edge_band2 = get_road_masks(img2, result_id=result_id, image_index=2)
            save_road_debug_images(img1, img2, road_mask1, road_mask2, edge_band1, edge_band2, result_id)
            for i in (1, 2):
                o, r = DRONE_DIR / f"overlay{i}_{result_id}.png", DRONE_DIR / f"road_mask{i}_{result_id}.png"
                if o.exists():
                    result[f"overlay_{i}_path"] = o
                if r.exists():
                    result[f"road_mask_{i}_path"] = r
            min_band_pixels = 200
            if edge_band1 is not None and edge_band1.sum() >= min_band_pixels:
                mask1 = edge_band1
            elif road_mask1 is not None and road_mask1.sum() >= min_band_pixels:
                mask1 = road_mask1
            if edge_band2 is not None and edge_band2.sum() >= min_band_pixels:
                mask2 = edge_band2
            elif road_mask2 is not None and road_mask2.sum() >= min_band_pixels:
                mask2 = road_mask2
        except Exception:
            pass
    # --- Primary matching: LoFTR -> DISK+LightGlue -> SIFT (point pairs for RANSAC) ---
    pts1, pts2, matcher_name = None, None, ""
    kp1_primary, kp2_primary = None, None
    good_matches_primary: list = []

    if USE_LEARNED_MATCHER:
        from app.drone_matchers import match_loftr, match_disk_lightglue, match_sift_classical
        pts1, pts2, matcher_name = match_loftr(match_gray1, match_gray2)
        if pts1 is None:
            pts1, pts2, matcher_name = match_disk_lightglue(match_gray1, match_gray2)
        if pts1 is None:
            pts1, pts2, kp1_primary, kp2_primary, good_matches_primary = match_sift_classical(
                match_prep1, match_prep2, lowe_ratio=LOWE_RATIO_THRESH
            )
            matcher_name = "sift"

    if pts1 is None or len(pts1) < 4:
        from app.drone_matchers import match_sift_classical
        pts1, pts2, kp1_primary, kp2_primary, good_matches_primary = match_sift_classical(
            match_prep1, match_prep2, lowe_ratio=LOWE_RATIO_THRESH
        )
        matcher_name = matcher_name or "sift"

    if pts1 is None or len(pts1) < 4:
        detector, _ = _create_detector()
        kp1, des1 = detector.detectAndCompute(match_prep1, mask1)
        kp2, des2 = detector.detectAndCompute(match_prep2, mask2)
        if mask1 is not None and (kp1 is None or len(kp1) < MIN_KEYPOINTS_TO_KEEP_MASK):
            kp1, des1 = detector.detectAndCompute(match_prep1, None)
        if mask2 is not None and (kp2 is None or len(kp2) < MIN_KEYPOINTS_TO_KEEP_MASK):
            kp2, des2 = detector.detectAndCompute(match_prep2, None)
        out = draw_side_by_side(img1, img2)
        out_path = DRONE_DIR / f"result_{result_id}.png"
        cv2.imwrite(str(out_path), out)
        kp1_path, kp2_path = _save_keypoint_images(img1, img2, kp1 or [], kp2 or [], result_id)
        result["matches_path"] = out_path
        result["matches_count"] = 0
        result["matcher_name"] = "none"
        result["keypoints_1_path"] = kp1_path
        result["keypoints_2_path"] = kp2_path
        return result

    # Optional: merge line-boundary matches
    if USE_LINE_MATCHING:
        try:
            from app.drone_matchers import match_lines_intersections
            line_pts1, line_pts2, _ = match_lines_intersections(
                match_gray1, match_gray2, match_prep1, match_prep2
            )
            if line_pts1 is not None and len(line_pts1) >= 4:
                pts1 = np.vstack([pts1, line_pts1])
                pts2 = np.vstack([pts2, line_pts2])
        except Exception:
            pass

    # Optional: merge tile-based matches
    if USE_TILE_MATCHING:
        try:
            from app.drone_matchers import match_tile_grid
            tile_pts1, tile_pts2 = match_tile_grid(match_prep1, match_prep2, grid=(4, 4))
            if tile_pts1 is not None and len(tile_pts1) >= 4:
                pts1 = np.vstack([pts1, tile_pts1])
                pts2 = np.vstack([pts2, tile_pts2])
        except Exception:
            pass

    # Optional: downweight repetitive regions — keep matches in higher-entropy areas
    if USE_REPETITIVENESS_PENALTY and len(pts1) > 20:
        try:
            from app.drone_matchers import local_repetitiveness, filter_matches_by_repetitiveness
            w1 = local_repetitiveness(match_prep1)
            w2 = local_repetitiveness(match_prep2)
            pts1_f, pts2_f = filter_matches_by_repetitiveness(pts1, pts2, w1, w2, percentile_keep=50.0)
            if len(pts1_f) >= 4:
                pts1, pts2 = pts1_f, pts2_f
        except Exception:
            pass

    if pts1 is None or len(pts1) < 4:
        detector, _ = _create_detector()
        kp1, des1 = detector.detectAndCompute(match_prep1, None)
        kp2, des2 = detector.detectAndCompute(match_prep2, None)
        out = draw_side_by_side(img1, img2)
        out_path = DRONE_DIR / f"result_{result_id}.png"
        cv2.imwrite(str(out_path), out)
        kp1_path, kp2_path = _save_keypoint_images(img1, img2, kp1 or [], kp2 or [], result_id)
        result["matches_path"] = out_path
        result["matches_count"] = 0
        result["matcher_name"] = matcher_name or "none"
        result["keypoints_1_path"] = kp1_path
        result["keypoints_2_path"] = kp2_path
        return result

    # Geometric verification: same RANSAC homography as before
    src_pts = pts1.reshape(-1, 1, 2).astype(np.float32)
    dst_pts = pts2.reshape(-1, 1, 2).astype(np.float32)
    H, inlier_mask = cv2.findHomography(
        dst_pts, src_pts, cv2.RANSAC, RANSAC_REPROJ_THRESHOLD
    )

    n_total = len(pts1)
    if H is None or inlier_mask is None:
        inlier_mask_flat = np.ones(n_total, dtype=np.uint8)
        H_used = None
    else:
        inlier_mask_flat = inlier_mask.ravel()

    inlier_idxs = np.where(inlier_mask_flat > 0)[0]
    H_used = H
    # When ECC was used: RANSAC H maps warped_img2 -> img1; for overlay warp original img2 by H_used @ H_ecc
    if H_ecc_2to1 is not None and H_used is not None:
        H_used = H_used @ H_ecc_2to1

    # For visualization: draw on original img1 and img2; if ECC used, pts2 were in warped space -> map to img2
    pts2_viz = pts2
    if H_ecc_2to1 is not None:
        H_inv = np.linalg.inv(H_ecc_2to1)
        pts2_viz = cv2.perspectiveTransform(pts2.reshape(-1, 1, 2).astype(np.float32), H_inv).reshape(-1, 2)

    # Build kp1, kp2, inliers for visualization (order must match pts1/pts2 for inlier_idxs)
    kp1 = [cv2.KeyPoint(float(pts1[i, 0]), float(pts1[i, 1]), 3.0) for i in range(n_total)]
    kp2 = [cv2.KeyPoint(float(pts2_viz[i, 0]), float(pts2_viz[i, 1]), 3.0) for i in range(n_total)]
    inliers = [cv2.DMatch(int(i), int(i), 0.0) for i in inlier_idxs]

    matches_count = len(inlier_idxs)
    inlier_ratio = matches_count / n_total if n_total else 0.0
    result["inlier_ratio"] = round(inlier_ratio, 4)
    result["matcher_name"] = matcher_name

    kp1_path, kp2_path = _save_keypoint_images(img1, img2, kp1, kp2, result_id)
    result["keypoints_1_path"] = kp1_path
    result["keypoints_2_path"] = kp2_path

    out_vis = cv2.drawMatches(
        img1, kp1, img2, kp2, inliers, None,
        matchColor=(0, 255, 0), singlePointColor=(255, 0, 0),
        flags=cv2.DrawMatchesFlags_NOT_DRAW_SINGLE_POINTS,
    )
    out_path = DRONE_DIR / f"result_{result_id}.png"
    cv2.imwrite(str(out_path), out_vis)
    result["matches_path"] = out_path
    result["matches_count"] = matches_count

    # SIFT vs LoFTR/learned comparison visualization
    if SAVE_SIFT_VS_LEARNED_COMPARISON and matcher_name != "sift":
        try:
            from app.drone_matchers import match_sift_classical
            sift_pts1, sift_pts2, skp1, skp2, sift_good = match_sift_classical(
                match_prep1, match_prep2, lowe_ratio=LOWE_RATIO_THRESH
            )
            if sift_pts1 is not None and len(sift_good) >= 4:
                s_src = sift_pts1.reshape(-1, 1, 2).astype(np.float32)
                s_dst = sift_pts2.reshape(-1, 1, 2).astype(np.float32)
                _, s_mask = cv2.findHomography(s_dst, s_src, cv2.RANSAC, RANSAC_REPROJ_THRESHOLD)
                s_inliers = [m for m, mask in zip(sift_good, s_mask.ravel()) if mask == 1] if s_mask is not None else sift_good
                vis_sift = cv2.drawMatches(
                    img1, skp1, img2, skp2, s_inliers, None,
                    matchColor=(0, 255, 0), singlePointColor=(255, 0, 0),
                    flags=cv2.DrawMatchesFlags_NOT_DRAW_SINGLE_POINTS,
                )
                vis_learned = cv2.drawMatches(
                    img1, kp1, img2, kp2, inliers, None,
                    matchColor=(0, 255, 0), singlePointColor=(255, 0, 0),
                    flags=cv2.DrawMatchesFlags_NOT_DRAW_SINGLE_POINTS,
                )
                h1, w1 = vis_sift.shape[:2]
                comp = np.zeros((h1 * 2 + 30, max(w1, 400), 3), dtype=np.uint8)
                comp[:] = 255
                comp[:h1, :w1] = vis_sift
                comp[h1 + 30 : h1 + 30 + h1, : vis_learned.shape[1]] = vis_learned
                cv2.putText(comp, f"SIFT inliers: {len(s_inliers)}", (10, h1 - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)
                cv2.putText(comp, f"{matcher_name} inliers: {matches_count}", (10, h1 + 30 + h1 - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)
                comp_path = DRONE_DIR / f"comparison_{result_id}.png"
                cv2.imwrite(str(comp_path), comp)
                result["comparison_path"] = comp_path
        except Exception:
            pass

    diff_path = _compute_discrepancy_overlay(
        img1, img2, kp1, kp2, inliers, result_id, homography=H_used
    )
    result["diff_path"] = diff_path
    return result


def draw_side_by_side(img1: np.ndarray, img2: np.ndarray) -> np.ndarray:
    h1, w1 = img1.shape[:2]
    h2, w2 = img2.shape[:2]
    out_h = max(h1, h2)
    out_w = w1 + w2
    out = np.zeros((out_h, out_w, 3), dtype=np.uint8)
    out[:h1, :w1] = img1
    out[:h2, w1 : w1 + w2] = img2
    return out
