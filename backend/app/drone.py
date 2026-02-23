from pathlib import Path
import uuid

from fastapi import APIRouter, HTTPException, UploadFile, status
from fastapi.responses import FileResponse

router = APIRouter()

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DRONE_DIR = DATA_DIR / "drone"
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


def _ensure_drone_dir() -> None:
    DRONE_DIR.mkdir(parents=True, exist_ok=True)


async def _run_match(image_t1: UploadFile, image_t2: UploadFile) -> dict:
    # Request: multipart form with image_t1 and image_t2 (both images; max 10 MB each).
    # Response: { "result_id": string, "matches_count": number, "download_url": string, "discrepancy_url"?: string|null }.
    for f in (image_t1, image_t2):
        content = await f.read()
        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Image too large (max 10 MB)",
            )
        await f.seek(0)

    _ensure_drone_dir()
    result_id = str(uuid.uuid4())

    try:
        from app.drone_pipeline import run_pipeline

        pipeline_result = run_pipeline(image_t1, image_t2, result_id)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Analysis failed",
        ) from exc

    result: dict = {
        "result_id": result_id,
        "matches_count": pipeline_result["matches_count"],
        "download_url": f"/drone/result/{result_id}",
    }
    if pipeline_result.get("inlier_ratio") is not None:
        result["inlier_ratio"] = pipeline_result["inlier_ratio"]
    if pipeline_result.get("matcher_name"):
        result["matcher_name"] = pipeline_result["matcher_name"]
    if pipeline_result.get("diff_path"):
        result["discrepancy_url"] = f"/drone/discrepancy/{result_id}"
    else:
        result["discrepancy_url"] = None
    if pipeline_result.get("comparison_path"):
        result["comparison_url"] = f"/drone/result/{result_id}/comparison"
    if pipeline_result.get("overlay_1_path"):
        result["overlay_1_url"] = f"/drone/result/{result_id}/overlay/1"
    if pipeline_result.get("overlay_2_path"):
        result["overlay_2_url"] = f"/drone/result/{result_id}/overlay/2"
    if pipeline_result.get("road_mask_1_path"):
        result["road_mask_1_url"] = f"/drone/result/{result_id}/road_mask/1"
    if pipeline_result.get("road_mask_2_path"):
        result["road_mask_2_url"] = f"/drone/result/{result_id}/road_mask/2"
    result["keypoints_1_url"] = f"/drone/result/{result_id}/keypoints/1"
    result["keypoints_2_url"] = f"/drone/result/{result_id}/keypoints/2"
    return result


@router.post("/match")
async def match_drone_images(image_t1: UploadFile, image_t2: UploadFile) -> dict:
    return await _run_match(image_t1, image_t2)


@router.post("/analyze")
async def analyze_drone_images(image_t1: UploadFile, image_t2: UploadFile) -> dict:
    """Backward-compatible wrapper returning the original result_image_url field."""
    result = await _run_match(image_t1, image_t2)
    return {"result_image_url": result["download_url"]}


@router.get("/result/{result_id}")
def get_result_image(result_id: str):
    # GET /drone/result/{result_id} — path param result_id; response: PNG image or 404.
    _ensure_drone_dir()
    path = DRONE_DIR / f"result_{result_id}.png"
    if not path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Result not found"
        )
    return FileResponse(path, media_type="image/png")


@router.get("/discrepancy/{result_id}")
def get_discrepancy_image(result_id: str):
    _ensure_drone_dir()
    path = DRONE_DIR / f"diff_{result_id}.png"
    if not path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Discrepancy overlay not found"
        )
    return FileResponse(path, media_type="image/png")


@router.get("/result/{result_id}/overlay/{image_num}")
def get_overlay_image(result_id: str, image_num: int):
    if image_num not in (1, 2):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="image_num must be 1 or 2")
    _ensure_drone_dir()
    path = DRONE_DIR / f"overlay{image_num}_{result_id}.png"
    if not path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Overlay not found")
    return FileResponse(path, media_type="image/png")


@router.get("/result/{result_id}/road_mask/{image_num}")
def get_road_mask_image(result_id: str, image_num: int):
    if image_num not in (1, 2):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="image_num must be 1 or 2")
    _ensure_drone_dir()
    path = DRONE_DIR / f"road_mask{image_num}_{result_id}.png"
    if not path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Road mask not found")
    return FileResponse(path, media_type="image/png")


@router.get("/result/{result_id}/keypoints/{image_num}")
def get_keypoints_image(result_id: str, image_num: int):
    if image_num not in (1, 2):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="image_num must be 1 or 2")
    _ensure_drone_dir()
    path = DRONE_DIR / f"kp{image_num}_{result_id}.png"
    if not path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Keypoints image not found")
    return FileResponse(path, media_type="image/png")


@router.get("/result/{result_id}/comparison")
def get_comparison_image(result_id: str):
    """SIFT vs LoFTR/learned matcher inliers comparison (two panels)."""
    _ensure_drone_dir()
    path = DRONE_DIR / f"comparison_{result_id}.png"
    if not path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Comparison image not found"
        )
    return FileResponse(path, media_type="image/png")
