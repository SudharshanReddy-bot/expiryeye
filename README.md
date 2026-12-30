# ExpiryEye (3D)

Mobile-first 3D kitchen-rack expiry tracker (depth = time).

## Run frontend
```powershell
cd "D:\aneesh project"
npm run dev -- --host 127.0.0.1 --port 5173
```
Open http://127.0.0.1:5173

## Run backend (scan/API)
```powershell
cd "D:\aneesh project"
python -m pip install -r server/requirements.txt
$env:GEMINI_API_KEY="YOUR_KEY"   # needed for photo date scan
uvicorn server.main:app --reload --host 127.0.0.1 --port 8000
```

## Env
- `GEMINI_API_KEY` - Gemini key for photo expiry reading
- `GEMINI_MODEL` - optional (default `gemini-3-flash-preview`)
- `REDIS_URL` / `UPSTASH_REDIS_URL` - optional Redis storage (falls back to in-memory)

## Notes
- Frontend works locally (localStorage) even without backend.
- Photo scan needs backend + `GEMINI_API_KEY`.
- Dates are never guessed; user confirms before saving.
