from fastapi import APIRouter, Request, Response, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List, Literal
from ..storage.memory import get_store

router = APIRouter()

class ItemIn(BaseModel):
    id: Optional[str] = None
    name: str = Field(min_length=1, max_length=120)
    category: str = "other"
    expiryDate: str
    mfgDate: Optional[str] = None
    shelfLifeDays: Optional[int] = None
    batch: Optional[str] = None
    quantity: int = Field(default=1, ge=1, le=999)
    unitLabel: Optional[str] = None

class ConsumeIn(BaseModel):
    mode: Literal["ate", "threw"]
    qty: int = Field(default=1, ge=1, le=999)

def uid(request: Request, response: Response) -> str:
    # Simple anonymous cookie id (replace with signed/secure cookie in prod)
    import secrets
    sid = request.cookies.get("ee_uid")
    if not sid:
        sid = secrets.token_urlsafe(16)
        response.set_cookie("ee_uid", sid, httponly=True, samesite="lax")
    return sid

@router.get("/items")
def list_items(request: Request, response: Response):
    store = get_store()
    return {"items": store.list(uid(request, response))}

@router.post("/items")
def add_item(payload: ItemIn, request: Request, response: Response):
    store = get_store()
    item = store.add(uid(request, response), payload.model_dump())
    return {"item": item}

@router.put("/items/{item_id}")
def edit_item(item_id: str, payload: ItemIn, request: Request, response: Response):
    store = get_store()
    item = store.update(uid(request, response), item_id, payload.model_dump())
    if not item:
        raise HTTPException(status_code=404, detail="not found")
    return {"item": item}

@router.delete("/items/{item_id}")
def delete_item(item_id: str, request: Request, response: Response):
    store = get_store()
    ok = store.delete(uid(request, response), item_id)
    if not ok:
        raise HTTPException(status_code=404, detail="not found")
    return {"ok": True}

@router.post("/items/{item_id}/consume")
def consume_item(item_id: str, payload: ConsumeIn, request: Request, response: Response):
    store = get_store()
    item = store.consume(uid(request, response), item_id, payload.mode, payload.qty)
    if not item:
        raise HTTPException(status_code=404, detail="not found")
    return {"item": item}
