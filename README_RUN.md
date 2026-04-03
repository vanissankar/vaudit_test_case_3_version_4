# Run the site (Next.js + bank extractor)

## 1) Prerequisites
- Node.js + npm
- Python + pip (required for real PDF extraction). If Python is missing, the UI still works using mock fallback for Step 4.

## 2) Start everything (recommended)
Run:

```powershell
.\run-site.ps1
```

## 3) Manual start
### Python backend (bank extractor)
```powershell
cd "c:\Users\Anis sankar V\Desktop\project vaudit\vaudit_test_case_3_version"
pip install -r requirements.txt
pip install fastapi uvicorn python-multipart
python app.py
```

Backend default URL: `http://localhost:8000`

### Next.js frontend
```powershell
cd "c:\Users\Anis sankar V\Desktop\project vaudit"
npm install
npm run dev
```

Frontend URL: `http://localhost:3000/login`

## 4) Environment variables
`c:\Users\Anis sankar V\Desktop\project vaudit\.env.local` contains:
- `PYTHON_BANK_API_BASE_URL=http://localhost:8000`
- `VAUDIT_BANK_USE_MOCK_FALLBACK=true` (so Step 4 works even without Python)

