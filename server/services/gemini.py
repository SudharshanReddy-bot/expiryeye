import os, json, base64, urllib.request, urllib.error

PROMPT = """Read this food/product label image.
Return ONLY JSON: {"items":[{"name":"...","expiry":"YYYY-MM-DD or empty","mfg":"YYYY-MM-DD or empty","months":0,"category":"pouch|carton|bottle|jar|medicine_strip|tube|other","notes":""}]}
Never guess dates. If date is unclear return empty string."""

def _call_gemini(photo: bytes, key: str, model: str, endpoint: str):
    body = {
        "contents": [{"parts": [
            {"inline_data": {"mime_type": "image/jpeg", "data": base64.b64encode(photo).decode()}},
            {"text": PROMPT},
        ]}],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.1},
    }
    url = f"{endpoint}/{model}:generateContent?key={key}"
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            reply = json.load(resp)
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", errors="ignore")[:500]
        raise RuntimeError(f"Gemini HTTP {e.code}: {detail}")
    text = reply["candidates"][0]["content"]["parts"][0]["text"].strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"): lines = lines[1:]
        if lines and lines[-1].strip().startswith("```"): lines = lines[:-1]
        text = "\n".join(lines).strip()
    parsed = json.loads(text)
    items = parsed.get("items", []) if isinstance(parsed, dict) else (parsed if isinstance(parsed, list) else [])
    return items

def scan_expiry_image(photo: bytes, mode: str = "many"):
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        raise ValueError("GEMINI_API_KEY not configured")
    base = os.environ.get("GEMINI_ENDPOINT", "").strip().rstrip("/")
    endpoints = [base] if base else [
        "https://generativelanguage.googleapis.com/v1beta/models",
        "https://generativelanguage.googleapis.com/v1/models",
    ]
    configured = os.environ.get("GEMINI_MODEL", "").strip()
    models = [m for m in [configured, "gemini-flash-latest", "gemini-3-flash-preview", "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-3.5-flash", "gemini-2.0-flash"] if m]
    seen=set(); model_list=[]
    for m in models:
        if m not in seen: seen.add(m); model_list.append(m)
    errors = []
    for endpoint in endpoints:
        for model in model_list:
            try:
                items = _call_gemini(photo, key, model, endpoint)
                if mode == "one":
                    items = items[:1]
                return items
            except Exception as e:
                errors.append(f"{model}@{endpoint.split('/')[-2]}: {e}")
                continue
    raise RuntimeError(" | ".join(errors)[:1200] or "scan failed")
