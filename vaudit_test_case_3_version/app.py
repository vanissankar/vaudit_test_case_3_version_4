import os
import shutil
import uuid
import time
import re
from typing import List
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime

# Engine imports
from engine.parser import extract_transactions_universally, clean_amount, extract_date, parse_date_obj
from engine.detector import extract_metadata
from engine.exporter import export_to_excel
import fitz

app = FastAPI(title="Bank Statement Extractor API")

# Enable CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = "./uploads"
RESULTS_DIR = "./results"
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(RESULTS_DIR, exist_ok=True)


def extract_statement_summary_totals(doc):
    """
    Reads statement summary totals from PDF text when present.
    Returns dict with total_credit, total_debit, closing_balance or None.
    """
    full_text = ""
    for i in range(len(doc)):
        try:
            full_text += "\n" + doc[i].get_text()
        except Exception:
            continue

    text = re.sub(r"\s+", " ", full_text)
    if "Statement Summary" not in text:
        return None

    def pick_amount(labels):
        for label in labels:
            pattern = rf"{label}\s*:?\s*([\d,]+\.\d{{2}})\s*\((?:Cr|CR|Dr|DR)\)"
            m = re.search(pattern, text, re.I)
            if m:
                return clean_amount(m.group(1))
        return None

    total_debit = pick_amount([
        "Total Withdrawal Amount",
        "Total Debit Amount",
        "Total Debits",
        "Total Withdrawals",
        "Total Payment Amount",
    ])
    total_credit = pick_amount([
        "Total Deposit Amount",
        "Total Credit Amount",
        "Total Credits",
        "Total Deposits",
        "Total Receipt Amount",
    ])
    closing_balance = pick_amount([
        "Closing Balance",
        "Final Balance",
        "Balance at End",
    ])

    if total_credit is None or total_debit is None or closing_balance is None:
        return None

    return {
        "total_credit": round(total_credit, 2),
        "total_debit": round(total_debit, 2),
        "closing_balance": round(closing_balance, 2),
    }


def summarize_by_balance_deltas(txns):
    """
    Computes credits/debits using running balance movement, which is robust
    against CR/DR side misclassification in parsed columns.
    """
    if not txns:
        return {
            "total_credit": 0.0,
            "total_debit": 0.0,
            "closing_balance": 0.0,
            "rows_checked": 0,
            "rows_matched": 0,
            "rows_mismatched": 0,
            "opening_balance": 0.0,
        }

    tolerance = 0.05
    credit_total = 0.0
    debit_total = 0.0
    rows_checked = 0
    rows_matched = 0
    rows_mismatched = 0

    valid_balances = [t[4] for t in txns if t[4] > 0]
    opening_balance = float(valid_balances[0]) if valid_balances else 0.0
    closing_balance = float(valid_balances[-1]) if valid_balances else 0.0

    prev_balance = None
    for t in txns:
        bal = t[4]
        if bal <= 0:
            continue
        if prev_balance is None:
            prev_balance = bal
            continue

        diff = round(bal - prev_balance, 2)
        rows_checked += 1
        if diff > 0:
            credit_total += diff
        elif diff < 0:
            debit_total += abs(diff)

        parsed_delta = round((t[2] or 0.0) - (t[3] or 0.0), 2)
        if abs(parsed_delta - diff) <= tolerance:
            rows_matched += 1
        else:
            rows_mismatched += 1

        prev_balance = bal

    return {
        "total_credit": round(credit_total, 2),
        "total_debit": round(debit_total, 2),
        "closing_balance": round(closing_balance, 2),
        "rows_checked": rows_checked,
        "rows_matched": rows_matched,
        "rows_mismatched": rows_mismatched,
        "opening_balance": round(opening_balance, 2),
    }

def get_ay_range(ay_str):
    try:
        parts = ay_str.split('-')
        start_year = int(parts[0].strip())
        fy_start = datetime(start_year, 4, 1)
        fy_end = datetime(start_year + 1, 3, 31, 23, 59, 59)
        return fy_start, fy_end
    except:
        raise ValueError("Invalid FY format. Use YYYY-YY.")

def normalize_transaction_date(date_str, ay_range):
    """
    Normalizes transaction date against FY window.
    Handles partial dates like DD-MM by inferring year from AY range.
    """
    if not date_str:
        return datetime(1900, 1, 1)

    parsed = parse_date_obj(date_str)
    if parsed.year != 1900:
        return parsed

    m = re.match(r"^\s*(\d{1,2})[/\-](\d{1,2})\s*$", str(date_str).strip())
    if m:
        dd = int(m.group(1))
        mm = int(m.group(2))
        for y in (ay_range[0].year, ay_range[1].year):
            try:
                cand = datetime(y, mm, dd)
            except ValueError:
                continue
            if ay_range[0] <= cand <= ay_range[1]:
                return cand
        try:
            return datetime(ay_range[0].year, mm, dd)
        except ValueError:
            pass

    return parsed

def process_single_pdf(filepath, ay_range):
    filename = os.path.basename(filepath)
    try:
        with fitz.open(filepath) as doc:
            if len(doc) == 0: return {"error": "Empty PDF"}
            
            first_page_words = doc[0].get_text_words()
            first_page_text = doc[0].get_text()
            metadata = extract_metadata(first_page_text, first_page_words)
            
            # Validation
            if metadata["Bank Name"] == "Not Found" and metadata["Account Number"] == "Not Found":
                return {"error": f"Invalid bank statement format: {filename}"}
            
            metadata["filename"] = filename
            metadata["page_count"] = len(doc)

            # Prefer authoritative statement-summary totals when available.
            statement_summary = extract_statement_summary_totals(doc)
            if statement_summary:
                metadata["summary_total_credit"] = statement_summary["total_credit"]
                metadata["summary_total_debit"] = statement_summary["total_debit"]
                metadata["summary_closing_balance"] = statement_summary["closing_balance"]
                metadata["summary_source"] = "statement_summary"
            
            all_txns = []
            for i in range(len(doc)):
                page_words = doc[i].get_text_words()
                all_txns.extend(extract_transactions_universally(page_words))
            
            # Filter by AY (FY window) with normalization for partial dates.
            start_date, end_date = ay_range
            filtered_txns = [t for t in all_txns if start_date <= normalize_transaction_date(t[0], ay_range) <= end_date]
            
            return {"metadata": metadata, "transactions": filtered_txns, "error": None}
    except Exception as e:
        return {"error": str(e), "filename": filename}


def classify_failure(error_msg: str):
    msg = (error_msg or "").lower()
    if "encrypted" in msg or "document closed or encrypted" in msg or "password" in msg:
        return "Encrypted"
    if "invalid bank statement format" in msg:
        return "Not Valid"
    return "Not Valid"

@app.post("/process")
async def process_statements(ay: str = Form(...), files: List[UploadFile] = File(...)):
    start_time = time.time()
    job_id = str(uuid.uuid4())
    job_dir = os.path.join(UPLOAD_DIR, job_id)
    os.makedirs(job_dir, exist_ok=True)
    
    try:
        ay_range = get_ay_range(ay)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    
    saved_files = []
    for file in files:
        file_path = os.path.join(job_dir, file.filename)
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        saved_files.append(file_path)
    
    account_groups = {}
    failures = []
    
    # Use ThreadPoolExecutor for multi-threaded processing
    with ThreadPoolExecutor(max_workers=min(len(saved_files), 4)) as executor:
        results = list(executor.map(lambda f: process_single_pdf(f, ay_range), saved_files))
    
    for res in results:
        if res.get("error"):
            failures.append({
                "filename": res.get("filename", "unknown.pdf"),
                "error": res.get("error")
            })
            continue
            
        meta = res["metadata"]
        txns = res["transactions"]
        acc_no = meta.get("Account Number", "Unknown")
        if acc_no == "Not Found" or not acc_no: acc_no = f"Unknown_{os.path.splitext(meta['filename'])[0]}"
        
        if acc_no not in account_groups:
            account_groups[acc_no] = {"metadata": meta, "transactions": [], "source_files": [], "summary_overrides": []}
        
        account_groups[acc_no]["transactions"].extend(txns)
        if meta.get("filename"):
            account_groups[acc_no]["source_files"].append(meta.get("filename"))
        if (
            meta.get("summary_total_credit") is not None
            and meta.get("summary_total_debit") is not None
            and meta.get("summary_closing_balance") is not None
        ):
            account_groups[acc_no]["summary_overrides"].append({
                "total_credit": float(meta["summary_total_credit"]),
                "total_debit": float(meta["summary_total_debit"]),
                "closing_balance": float(meta["summary_closing_balance"]),
            })

    final_results = []
    for acc_no, data in account_groups.items():
        txns = data["transactions"]
        txns.sort(key=lambda x: parse_date_obj(x[0]))

        bal_summary = summarize_by_balance_deltas(txns)
        acc_credit = bal_summary["total_credit"]
        acc_debit = bal_summary["total_debit"]
        final_balance = bal_summary["closing_balance"]

        # If statement summary totals are available, use them as the source of truth.
        overrides = data.get("summary_overrides", [])
        if overrides:
            acc_credit = round(sum(o["total_credit"] for o in overrides), 2)
            acc_debit = round(sum(o["total_debit"] for o in overrides), 2)
            final_balance = round(overrides[-1]["closing_balance"], 2)
        
        # Export to Excel
        export_filename = f"{acc_no}_{job_id[:8]}.xlsx"
        export_path = os.path.join(RESULTS_DIR, export_filename)
        export_to_excel(txns, data["metadata"], export_path)
        
        final_results.append({
            "row_id": f"acc:{acc_no}",
            "account_no": acc_no,
            "bank": data["metadata"].get("Bank Name", "N/A"),
            "transaction_count": len(txns),
            "total_credit": round(acc_credit, 2),
            "total_debit": round(acc_debit, 2),
            "final_balance": final_balance,
            "status": "Processed",
            "reconciliation": {
                "rows_checked": bal_summary["rows_checked"],
                "rows_matched": bal_summary["rows_matched"],
                "rows_mismatched": bal_summary["rows_mismatched"],
                "opening_balance": bal_summary["opening_balance"],
            },
            "source_files": sorted(list(set(data.get("source_files", [])))),
            "download_url": f"/download/{export_filename}",
            "filename": export_filename
        })

    # Add one row per failed file (unknown bank/account/totals)
    for f in failures:
        status = classify_failure(f.get("error", ""))
        final_results.append({
            "row_id": f"failed:{f.get('filename','unknown.pdf')}",
            "account_no": "Unknown",
            "bank": "Unknown",
            "transaction_count": 0,
            "total_credit": None,
            "total_debit": None,
            "final_balance": None,
            "status": status,
            "source_file": f.get("filename","unknown.pdf"),
            "error": f.get("error","")
        })

    end_time = time.time()
    return {
        "status": "partial_success" if failures else "success",
        "job_id": job_id,
        "time_taken": round(end_time - start_time, 2),
        "results": final_results,
        "failed_files": failures
    }

@app.get("/download/{filename}")
async def download_file(filename: str):
    file_path = os.path.join(RESULTS_DIR, filename)
    if os.path.exists(file_path):
        return FileResponse(file_path, filename=filename)
    raise HTTPException(status_code=404, detail="File not found")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
