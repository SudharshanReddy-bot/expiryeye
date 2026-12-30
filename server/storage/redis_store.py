import os, json, time, uuid
from typing import Optional, List

try:
    from redis import Redis
except Exception:
    Redis = None

class RedisStore:
    def __init__(self):
        url = os.environ.get("UPSTASH_REDIS_URL") or os.environ.get("REDIS_URL")
        token = os.environ.get("UPSTASH_REDIS_TOKEN")
        if not url or Redis is None:
            raise RuntimeError("Redis not configured")
        # Upstash uses rediss:// with token as password sometimes; support both styles.
        if token and url.startswith("https://"):
            # Upstash REST URL not supported by redis-py; keep simple: require redis URL.
            raise RuntimeError("Use REDIS_URL (redis:// / rediss://) for redis-py")
        self.r = Redis.from_url(url, decode_responses=True)

    def _key(self, uid: str) -> str:
        return f"expiryeye:{uid}:items"

    def list(self, uid: str) -> List[dict]:
        raw = self.r.get(self._key(uid))
        return json.loads(raw) if raw else []

    def _save(self, uid: str, items: List[dict]):
        self.r.set(self._key(uid), json.dumps(items, ensure_ascii=False))

    def add(self, uid: str, payload: dict) -> dict:
        items = self.list(uid)
        item = {**payload}
        item["id"] = item.get("id") or ("i_" + uuid.uuid4().hex[:10])
        now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        item.setdefault("createdAt", now)
        item["updatedAt"] = now
        item.setdefault("history", [{"id": uuid.uuid4().hex[:8], "at": now, "action": "added"}])
        items.append(item)
        self._save(uid, items)
        return item

    def update(self, uid: str, item_id: str, payload: dict) -> Optional[dict]:
        items = self.list(uid)
        for i, it in enumerate(items):
            if it.get("id") == item_id:
                now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
                items[i] = {**it, **payload, "id": item_id, "updatedAt": now}
                self._save(uid, items)
                return items[i]
        return None

    def delete(self, uid: str, item_id: str) -> bool:
        items = self.list(uid)
        new = [it for it in items if it.get("id") != item_id]
        if len(new) == len(items):
            return False
        self._save(uid, new)
        return True

    def consume(self, uid: str, item_id: str, mode: str, qty: int) -> Optional[dict]:
        items = self.list(uid)
        for it in items:
            if it.get("id") == item_id:
                now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
                it["quantity"] = max(0, int(it.get("quantity", 1)) - int(qty))
                it.setdefault("history", []).append({"id": uuid.uuid4().hex[:8], "at": now, "action": mode, "qty": qty})
                it["updatedAt"] = now
                self._save(uid, items)
                return it
        return None
