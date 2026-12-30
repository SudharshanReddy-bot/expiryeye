import os, time, uuid
from typing import Dict, List, Optional

# Minimal in-memory store. Replace with Upstash Redis in production.
_DB: Dict[str, List[dict]] = {}

class MemoryStore:
    def list(self, uid: str) -> List[dict]:
        return list(_DB.get(uid, []))

    def add(self, uid: str, payload: dict) -> dict:
        item = {**payload}
        item["id"] = item.get("id") or ("i_" + uuid.uuid4().hex[:10])
        now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        item.setdefault("createdAt", now)
        item["updatedAt"] = now
        item.setdefault("history", [{"id": uuid.uuid4().hex[:8], "at": now, "action": "added"}])
        _DB.setdefault(uid, []).append(item)
        return item

    def update(self, uid: str, item_id: str, payload: dict) -> Optional[dict]:
        items = _DB.get(uid, [])
        for i, it in enumerate(items):
            if it.get("id") == item_id:
                now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
                updated = {**it, **payload, "id": item_id, "updatedAt": now}
                items[i] = updated
                return updated
        return None

    def delete(self, uid: str, item_id: str) -> bool:
        items = _DB.get(uid, [])
        n = len(items)
        _DB[uid] = [it for it in items if it.get("id") != item_id]
        return len(_DB[uid]) != n

    def consume(self, uid: str, item_id: str, mode: str, qty: int) -> Optional[dict]:
        items = _DB.get(uid, [])
        for it in items:
            if it.get("id") == item_id:
                now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
                it["quantity"] = max(0, int(it.get("quantity", 1)) - int(qty))
                it.setdefault("history", []).append({"id": uuid.uuid4().hex[:8], "at": now, "action": mode, "qty": qty})
                it["updatedAt"] = now
                return it
        return None

_store = None

def get_store():
    global _store
    if _store is not None:
        return _store
    # Prefer Redis when configured
    if os.environ.get("REDIS_URL") or os.environ.get("UPSTASH_REDIS_URL"):
        try:
            from .redis_store import RedisStore
            _store = RedisStore()
            return _store
        except Exception:
            pass
    _store = MemoryStore()
    return _store
