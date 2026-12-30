from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from ..services.gemini import scan_expiry_image

router = APIRouter()

@router.post("/scan/photo")
async def scan_photo(photo: UploadFile = File(...), mode: str = Form("many")):
    data = await photo.read()
    if len(data) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="too large")
    try:
        items = scan_expiry_image(data, mode=mode)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"scan failed: {str(e)[:800]}")
    return {"items": items}
