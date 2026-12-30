import os, json, base64, urllib.request

PROMPT = """Read this food/product label image.
Return ONLY JSON: {"items":[{"name":"...","expiry":"YYYY-MM-DD or empty","mfg":"YYYY-MM-DD or empty","months":0,"category":"pouch|carton|bottle|jar|medicine_strip|tube|other","notes":""}]}
Never guess dates. If date is unclear return empty string."""

def scan_expiry_image(photo: bytes, mode: str = "many"):
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        raise ValueError("GEMINI_API_KEY not configured")
    model = os.environ.get("GEMINI_MODEL", "gemini-3-flash-preview").strip() or "gemini-3-flash-preview"
    endpoint = os.environ.get("GEMINI_ENDPOINT", "https://generativelanguage.googleapis.com/v1beta/models").rstrip("/")
    body = {
        "contents": [{"parts": [
            {"inline_data": {"mime_type": "image/jpeg", "data": base64.b64encode(photo).decode()}},
            {"text": PROMPT},
        ]}],
        "generationConfig": {"responseMimeType": "application/json"},
    }
    req = urllib.request.Request(
        f"{endpoint}/{model}:generateContent",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": key},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        reply = json.load(resp)
    text = reply["candidates"][0]["content"]["parts"][0]["text"].strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"): lines = lines[1:]
        if lines and lines[-1].strip().startswith("```"): lines = lines[:-1]
        text = "\n".join(lines).strip()
    parsed = json.loads(text)
    items = parsed.get("items", []) if isinstance(parsed, dict) else (parsed if isinstance(parsed, list) else [])
    if mode == "one":
        items = items[:1]
    return items
