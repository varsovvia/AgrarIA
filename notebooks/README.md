# Notebooks

## drone_matching_strategies.ipynb (recommended)

**Road segmentation is disabled.** This notebook compares matching strategies for agricultural aerial imagery (repetitive textures, different illumination, time gaps):

1. **SIFT baseline** (no road mask)
2. **LoFTR** (dense/learned) — install: `pip install kornia`
3. **Optional ECC pre-alignment** (toggleable, pyramid)
4. **Line-based** (LSD line segments → SIFT at line midpoints)
5. **Tile-based** (4×4 grid, per-tile RANSAC, aggregate inliers)
6. **Repetitiveness penalty** (prefer high local variance / less periodic regions)

Same RANSAC homography and reporting for all. Final cell prints a comparison table (#matches, inlier ratio). Use **two** image paths in `IMAGE_PATHS`.

## drone_pipeline_tests.ipynb

Legacy notebook (load images, optional road segmentation, keypoints). For full strategy comparison use `drone_matching_strategies.ipynb`.

**How to run (either notebook)**

1. Open in Jupyter or VS Code; kernel = backend Python (opencv, numpy, matplotlib; for LoFTR: `pip install kornia`).
2. Set `IMAGE_PATHS` (one or two paths; two for matching).
3. Run cells top to bottom.
