import re
from datetime import datetime

def clean_amount(text):
    if not text: return 0.0
    text = str(text).strip()
    # Stricter cleaning: remove all but digits, dots, and minus
    # If there are multiple numbers in the cell (separated by space), take the last one (usually the amount)
    # or the one that looks most like an amount.
    parts = text.split()
    if len(parts) > 1:
        # Try to find one with a dot or comma
        for p in reversed(parts):
            if "." in p or "," in p:
                text = p
                break
        else:
            text = parts[-1]

    # Reference ID protection: If it's a long string of digits without typical amount formatting
    if len(re.sub(r'[^0-9]', '', text)) > 11:
        if "." not in text and "," not in text:
            return 0.0
            
    if "(" in text and ")" in text: 
        text = "-" + text.replace("(", "").replace(")", "")
    text = text.replace(",", "")
    if text.count(".") > 1:
        parts = text.split(".")
        text = "".join(parts[:-1]) + "." + parts[-1]
    
    text = re.sub(r'[^\d.\-]', '', text)
    try:
        val = float(text)
        # Avoid astronomically large or suspicious numbers
        if abs(val) > 1e11: return 0.0 
        # For Credit/Debit columns, negative numbers are almost always parsing errors (e.g. from Ref IDs in brackets)
        # We will handle negative signs later if needed, but for now, we only want magnitude for CR/DR
        return abs(val) 
    except:
        return 0.0

def clean_description(text):
    if not text: return ""
    text = re.sub(r'Page \d+ of \d+.*', '', text, flags=re.I)
    text = re.sub(r'Generated on.*', '', text, flags=re.I)
    noise = [
        r"This is a computer generated.*",
        r"Please notify the bank immediately.*",
        r"Statements are sent to customers only.*",
        r"We would like to reiterate.*",
        r"Never disclose your passwords.*",
        r"are covered under the insurance scheme.*",
        r"Nomination details for your Savings/Deposit accounts.*",
        r"within 30 days from statement.*",
        r"Report irregularities, if any.*"
    ]
    for n in noise:
        text = re.sub(n, '', text, flags=re.I | re.DOTALL)
    # Remove fragments of reference IDs that leaked from amount columns if they are just long numbers
    text = re.sub(r'\b\d{12,}\b', '', text)
    return re.sub(r'\s+', ' ', text).strip()

def is_date(text):
    text = text.strip()
    if not text: return False
    # Numeric (DD/MM/YYYY, MM/DD/YYYY, DD-MM-YY, partial DD/MM, or /YYYY)
    numeric_p = r'\b\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}\b'
    partial_p = r'\b\d{1,2}[/\-]\d{1,2}[/\-]?\b'
    year_p = r'\b/?\d{2,4}\b' # Leniency for stacked years
    # Text-based (10th April 2025, 1st Jan 25, 22-Oct-23)
    text_p = r'\b\d{1,2}(?:st|nd|rd|th)?[\s\-](?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[\s\-]\d{2,4}\b'
    
    for p in [numeric_p, text_p, partial_p]:
        if re.search(p, text, re.I):
            return True
    return False

def extract_date(text):
    numeric_p = r'\b\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}\b'
    text_p = r'\b\d{1,2}(?:st|nd|rd|th)?[\s\-](?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[\s\-]\d{2,4}\b'
    partial_p = r'\b\d{1,2}[/\-]\d{1,2}[/\-]?\b'
    
    for p in [numeric_p, text_p, partial_p]:
        m = re.search(p, text, re.I)
        if m: return m.group(0)
    return ""

def parse_date_obj(date_str):
    """Parses various date strings into a datetime object for sorting and filtering."""
    if not date_str: return datetime(1900, 1, 1)
    # Clean ordinal suffixes: 1st, 2nd, 3rd, 4th -> 1, 2, 3, 4
    clean_date = re.sub(r'(\d+)(st|nd|rd|th)', r'\1', date_str, flags=re.I).strip()
    # Replace dots/hyphens with slashes for standard numeric parsing
    clean_date = clean_date.replace(".", "/").replace("-", "/")
    
    formats = [
        "%d/%m/%Y", "%m/%d/%Y", "%d/%m/%y", "%m/%d/%y",
        "%d %b %Y", "%d %B %Y", "%d %b %y", "%d %B %y",
        "%d/%b/%y", "%d/%b/%Y", "%d/%B/%Y",
        "%Y/%m/%d"
    ]
    
    for fmt in formats:
        try:
            return datetime.strptime(clean_date, fmt)
        except:
            continue
            
    # Fallback to older logic for space-separated
    for fmt in ("%d %b %y", "%d %b %Y", "%d%b%y", "%d %B %y"):
        try:
            return datetime.strptime(date_str.strip(), fmt)
        except:
            continue
            
    return datetime(1900, 1, 1)

def extract_transactions_from_text(page_text):
    # Second-level fallback for vertically stacked entries (date + desc + amount in lines).
    lines = [l.strip() for l in page_text.splitlines() if l.strip()]
    txns = []
    i = 0
    while i < len(lines):
        if not is_date(lines[i]):
            i += 1
            continue
        date_val = extract_date(lines[i]) or lines[i]

        # skip duplicate date lines (common in this format)
        if i + 1 < len(lines) and lines[i+1].strip() == lines[i].strip():
            i += 2
        else:
            i += 1

        desc_lines = []
        cr = dr = bal = 0.0
        while i < len(lines):
            line = lines[i]
            if is_date(line) and (cr > 0 or dr > 0 or bal > 0):
                break
            amount_match = re.search(r'(-?[\d,]+\.\d{2})', line)
            if amount_match:
                amount = clean_amount(amount_match.group(1))
                # next line may contain DR/CR and balance as in Axis format
                if i + 1 < len(lines):
                    nxt = lines[i+1].upper()
                    bal_match = re.search(r'(-?[\d,]+\.\d{2})', nxt)
                    if bal_match:
                        bal = clean_amount(bal_match.group(1))
                        if 'DR' in nxt:
                            dr = amount
                            cr = 0.0
                        elif 'CR' in nxt:
                            cr = amount
                            dr = 0.0
                        else:
                            # if line doesn't explicitly carry DR/CR, guess by sign
                            if amount >= 0:
                                dr = amount
                            else:
                                cr = abs(amount)
                        i += 2
                        break
                # no DR/CR line, keep as amount and continue
                i += 1
            else:
                desc_lines.append(line)
                i += 1

        desc = " ".join(desc_lines).strip()
        if date_val and (cr > 0 or dr > 0 or bal > 0):
            txns.append([date_val, desc, cr, dr, bal])

    return txns


def extract_transactions_universally(page_words):
    if not page_words: return []
    page_words.sort(key=lambda x: (x[1], x[0]))

    lines = []
    curr_y = -1
    curr_line = []
    for w in page_words:
        if abs(w[1] - curr_y) > 4:
            if curr_line: lines.append(curr_line)
            curr_line = [w]; curr_y = w[1]
        else:
            curr_line.append(w)
    if curr_line: lines.append(curr_line)

    header_keywords = ["DATE", "PARTICULARS", "DESCRIPTION", "NARRATION", "CHQ", "REF", "DEPOSIT", "WITHDRAWAL", "CREDIT", "DEBIT", "BALANCE", "WITHDRAWALS", "DEPOSITS", "NARRATIVE", "VALUE", "POST"]
    header_y = None
    columns = [] 

    for i, line in enumerate(lines):
        line_text = " ".join([w[4].upper() for w in line])
        if "SUMMARY" in line_text or "OPENING" in line_text or "PERIOD" in line_text: continue
        
        combined_line = list(line)
        if i + 1 < len(lines): combined_line.extend(lines[i+1])
        combined_text = " ".join([w[4].upper() for w in combined_line])
        
        matches = [k for k in header_keywords if k in combined_text]
        if len(matches) >= 3:
                temp_cols = []
                for w in combined_line:
                    val = w[4].upper().strip(":. -/")
                    if any(k in val or val in k for k in header_keywords):
                        if not any(abs(c["x0"] - w[0]) < 10 for c in temp_cols):
                            temp_cols.append({"name": val, "x0": w[0], "x1": w[2]})

                # Accept VALUE as date-header equivalent (e.g. "Value Date")
                if any("DATE" in c["name"].upper() or "VALUE" in c["name"].upper() for c in temp_cols):
                    header_y = max(line[0][1], lines[i+1][0][1]) if i+1 < len(lines) else line[0][1]
                    columns = temp_cols
                    break
    if not columns:
        # Strategy C: Universal Column Discovery (If headers fail)
        # Identify the "Pillars" of data
        max_x = max((w[2] for w in page_words), default=0)
        bin_count = max(12, int(max_x // 50) + 2)
        bin_width = max(50, int(max_x / bin_count) + 1)
        bins = [{"x0": i*bin_width, "x1": (i+1)*bin_width, "dates": 0, "amounts": 0} for i in range(bin_count)]
        for w in page_words:
            idx = int(((w[0]+w[2])/2)/bin_width)
            if 0 <= idx < len(bins):
                if is_date(w[4]):
                    bins[idx]["dates"] += 1
                elif "." in w[4] and re.search(r'\d+\.\d{2}', w[4]):
                    bins[idx]["amounts"] += 1
        
        # Build zones based on pillars
        for i, b in enumerate(bins):
            if b["dates"] >= 3:
                columns.append({"name": "DATE", "x0": b["x0"], "x1": b["x1"]})
            elif b["amounts"] >= 3:
                # Disambiguate Credit vs Balance by X-pos (simplistic but works for generic)
                name = "BALANCE" if b["x0"] > 400 else "DEBIT"
                if any(c["name"] == "DEBIT" for c in columns) and name == "DEBIT": name = "CREDIT"
                columns.append({"name": name, "x0": b["x0"], "x1": b["x1"]})
        
        if not columns: return [] # Table truly not found
        header_y = 0 # No specific header y-limit if discovered dynamically

    columns.sort(key=lambda x: x["x0"])
    zones = []
    for i in range(len(columns)):
        start_x = columns[i]["x0"] - 35 if i == 0 else (columns[i-1]["x1"] + columns[i]["x0"]) / 2
        end_x = columns[i]["x1"] + 150 if i == len(columns) - 1 else (columns[i]["x1"] + columns[i+1]["x0"]) / 2
        
        role = "other"
        name = columns[i]["name"].upper()
        if any(x in name for x in ["DATE", "VALUE", "POST"]):
            role = "date"
        elif any(x in name for x in ["DESC", "PARTICULAR", "NARRATION", "REMARK"]):
            role = "desc"
        elif any(x in name for x in ["DEPOSIT", "CREDIT", "CR", "INWARD", "DEPOSITS"]):
            role = "cr"
        elif any(x in name for x in ["WITHDRAWAL", "DEBIT", "DR", "OUTWARD", "WITHDRAWALS"]):
            role = "dr"
        elif "BALANCE" in name:
            role = "bal"
        elif any(x in name for x in ["CHQ", "REF", "CODE", "VAL"]): role = "other"
        
        zones.append({"role": role, "name": name, "x0": start_x, "x1": end_x})

    transactions = []
    current_txn = None

    for line in lines:
        if line[0][1] <= header_y + 4: continue
        
        cells = {"date": "", "desc": "", "cr": "", "dr": "", "bal": ""}
        for w in line:
            wxmid = (w[0] + w[2]) / 2
            for z in zones:
                if z["x0"] <= wxmid <= z["x1"]:
                    cells[z["role"]] = (cells.get(z["role"], "") + " " + w[4]).strip()
                    break

        date_val = cells.get("date", "")
        if is_date(date_val):
            dt = extract_date(date_val)
            if current_txn: 
                # Vertical Date Stitching: 
                # If current word has a date but looks like a year-fragment (/2024),
                # and previous transaction has a partial date (18/04), join them.
                if dt.startswith("/") and len(current_txn[0]) <= 5:
                    current_txn[0] = current_txn[0] + dt
                    # Also collect any other data from this "complementing" line
                    if cells.get("desc"): current_txn[1] += " " + cells["desc"]
                    if cells.get("cr"): current_txn[2] = cells["cr"]
                    if cells.get("dr"): current_txn[3] = cells["dr"]
                    if cells.get("bal"): current_txn[4] = cells["bal"]
                    continue
                else: transactions.append(current_txn)
            
            # Fresh transaction line
            current_txn = [dt, cells.get("desc", ""), cells.get("cr", ""), cells.get("dr", ""), cells.get("bal", "")]
        elif current_txn:
            # Continuation line: ONLY update description. 
            # DO NOT merge amounts from continuation lines to prevent Ref ID leaks.
            desc_cont = cells.get("desc", "").strip()
            if desc_cont: current_txn[1] += " " + desc_cont
            # Fallback: if main line amount was empty but continuation has it (rare)
            if not current_txn[2] and cells.get("cr", ""): current_txn[2] = cells["cr"]
            if not current_txn[3] and cells.get("dr", ""): current_txn[3] = cells["dr"]
            if not current_txn[4] and cells.get("bal", ""): current_txn[4] = cells["bal"]
            
    if current_txn: transactions.append(current_txn)

    final_txns = []
    for t in transactions:
        t[1] = clean_description(t[1])
        t[2] = clean_amount(t[2])
        t[3] = clean_amount(t[3])
        t[4] = clean_amount(t[4])
        if t[0] and (t[1] or t[2] or t[3] or t[4] > 0):
            final_txns.append(t)

    # Fallback: if CR/DR are missing but BALANCE exists, infer from sequential balance difference.
    prev_balance = None
    for tx in final_txns:
        if prev_balance is not None and tx[4] > 0 and tx[2] == 0 and tx[3] == 0:
            diff = round(tx[4] - prev_balance, 2)
            if abs(diff) > 0.005:
                if diff > 0:
                    tx[2] = diff
                    tx[3] = 0.0
                else:
                    tx[3] = abs(diff)
                    tx[2] = 0.0
        prev_balance = tx[4] if tx[4] != 0 else prev_balance

    # Cleanup: when statement uses two-row style (desc row + amount row) merge them.
    consolidated = []
    i = 0
    while i < len(final_txns):
        tx = final_txns[i]
        if i + 1 < len(final_txns):
            nxt = final_txns[i + 1]
            same_date = tx[0] == nxt[0]
            tx_desc = tx[1].strip()
            nxt_desc = nxt[1].strip()
            tx_amt = tx[2] > 0 or tx[3] > 0
            nxt_amt = nxt[2] > 0 or nxt[3] > 0

            # Pattern: first line has description only, second line has amount only (same date)
            if same_date and tx_desc and not tx_amt and not nxt_desc and nxt_amt:
                merged_bal = nxt[4] if nxt[4] > 0 else tx[4]
                consolidated.append([tx[0], tx[1], nxt[2], nxt[3], merged_bal])
                i += 2
                continue

            # Pattern: first line has amount only, second line has description only (same date)
            if same_date and not tx_desc and tx_amt and nxt_desc and not nxt_amt:
                merged_bal = nxt[4] if nxt[4] > 0 else tx[4]
                consolidated.append([tx[0], nxt[1], tx[2], tx[3], merged_bal])
                i += 2
                continue

        consolidated.append(tx)
        i += 1

    # Fallback: blank description rows inherit last non-empty description on same date.
    last_desc_by_date = {}
    for idx in range(len(consolidated)):
        cur = consolidated[idx]
        date = cur[0]
        desc = cur[1].strip()

        if desc:
            last_desc_by_date[date] = desc
            continue

        if cur[2] > 0 or cur[3] > 0:
            # if same date has seen description already, reuse it
            if date in last_desc_by_date:
                consolidated[idx][1] = last_desc_by_date[date]

    # Row-wise balance reconciliation:
    # enforce per-row accounting consistency with running balance:
    # prev_balance + credit - debit ~= current_balance
    # This gives more precise totals and catches CR/DR side misclassification.
    tolerance = 0.05
    prev_balance = None
    for tx in consolidated:
        cur_balance = tx[4]
        if cur_balance <= 0:
            continue

        if prev_balance is None:
            # opening balance is implicit for first row; keep parsed CR/DR as-is.
            prev_balance = cur_balance
            continue

        delta = round(cur_balance - prev_balance, 2)
        parsed_cr = tx[2]
        parsed_dr = tx[3]

        has_cr = parsed_cr > 0
        has_dr = parsed_dr > 0

        # Case 1: amount exists on one side only, but wrong side due to column mapping.
        if has_cr ^ has_dr:
            amt = parsed_cr if has_cr else parsed_dr
            if abs(abs(delta) - amt) <= tolerance and abs(delta) > 0.005:
                if delta > 0:
                    tx[2] = amt
                    tx[3] = 0.0
                else:
                    tx[3] = amt
                    tx[2] = 0.0
            # Case 2: amount missing/incorrect; derive exact amount from balance delta.
            elif abs(delta) > tolerance:
                if delta > 0:
                    tx[2] = abs(delta)
                    tx[3] = 0.0
                elif delta < 0:
                    tx[3] = abs(delta)
                    tx[2] = 0.0
                else:
                    tx[2] = 0.0
                    tx[3] = 0.0
        # Case 3: both sides populated (rare OCR/parser leak). keep the side that matches delta.
        elif has_cr and has_dr:
            if delta > tolerance:
                tx[2] = abs(delta)
                tx[3] = 0.0
            elif delta < -tolerance:
                tx[3] = abs(delta)
                tx[2] = 0.0
            else:
                tx[2] = 0.0
                tx[3] = 0.0
        # Case 4: neither side populated; infer from balance movement.
        else:
            if delta > tolerance:
                tx[2] = abs(delta)
                tx[3] = 0.0
            elif delta < -tolerance:
                tx[3] = abs(delta)
                tx[2] = 0.0

        prev_balance = cur_balance

    return consolidated
