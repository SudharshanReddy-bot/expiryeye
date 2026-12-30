from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from ..services.gemini import scan_expiry_image
import os, json, urllib.request, urllib.error

router = APIRouter()

@router.get("/scan/models")
def list_models():
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        raise HTTPException(status_code=400, detail="GEMINI_API_KEY not configured")
    for base in ["https://generativelanguage.googleapis.com/v1beta/models", "https://generativelanguage.googleapis.com/v1/models"]:
        try:
            req = urllib.request.Request(f"{base}?key={key}", headers={"Content-Type":"application/json"})
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = json.load(resp)
            names = [m.get("name") for m in (data.get("models") or []) if "generateContent" in (m.get("supportedGenerationMethods") or [])]
            return {"endpoint": base, "models": names[:30]}
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf-8", errors="ignore")[:500]
            last = {"endpoint": base, "error": detail, "code": e.code}
        except Exception as e:
            last = {"endpoint": base, "error": str(e)[:300]}
    raise HTTPException(status_code=502, detail=last)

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
