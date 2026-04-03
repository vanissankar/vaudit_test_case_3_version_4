import re

def normalize_text(text):
    if not text: return ""
    return re.sub(r'[^A-Z0-9]', '', text.upper())

# Robust Standard Labels for Hybrid Search
HEADERS = {
    "ACCOUNT_HOLDER": ["Account Holder Name", "Account Name", "Name", "Customer Name", "Customer Name :", "MR ", "MRS ", "MS ", "Account Holder"],
    "ACCOUNT_NUMBER": ["Account Number", "Account No", "A/C No", "A/C Number", "A/C No.", "Acc.No.", "Account No :", "Ac No", "Customer Acc No", "Customer A/c No", "A/c No.", "A/c Number"],
    "IFSC": ["IFSC", "IFSC Code", "IFSC No", "RTGS/NEFT IFSC", "Branch IFSC"],
    "MICR": ["MICR", "MICR Code"],
    "BRANCH": ["Branch", "Branch Name", "Branch :", "Office", "Branch Office"],
    "STATEMENT_DATE": ["Statement Date", "Date :", "Date of Issue", "Date", "Statement for the period"]
}

def extract_metadata_from_coords(page_words, labels):
    """Refined coordinate-based extraction for high precision."""
    for label in labels:
        label_norm = normalize_text(label)
        # Group page words into lines for multi-word label matching
        lines = []
        curr_y = -1
        curr_line = []
        for w in sorted(page_words, key=lambda x: (x[1], x[0])):
            if abs(w[1] - curr_y) > 4:
                if curr_line: lines.append(curr_line)
                curr_line = [w]; curr_y = w[1]
            else: curr_line.append(w)
        if curr_line: lines.append(curr_line)

        for line in lines:
            line_text_norm = normalize_text(" ".join([w[4] for w in line]))
            if label_norm in line_text_norm:
                # Find the label word coordinates on this line
                label_words = [w for w in line if normalize_text(w[4]) in label_norm]
                if not label_words: continue
                x1 = max([w[2] for w in label_words])
                curr_y = line[0][1]
                
                # Check words to the right on SAME line
                line_words_right = [pw for pw in line if pw[0] > x1 and pw[0] - x1 < 300]
                if line_words_right:
                    line_words_right.sort(key=lambda x: x[0])
                    collected = []
                    prev_x = x1
                    is_acc = any(k in label.upper() for k in ["ACCOUNT", "A/C"])
                    for pw in line_words_right:
                        gap = abs(pw[0] - prev_x)
                        if is_acc and gap > 20: break 
                        if not is_acc and gap > 50: break
                        if any(k in pw[4].upper() for k in ["DATE", "PERIOD", "FROM", "TO", "STATEMENT"]): break
                        collected.append(pw[4])
                        prev_x = pw[2]
                    
                    val = " ".join(collected).strip()
                    val = re.sub(r'^[:\- ]+', '', val).strip()
                    if val and len(val) > 1: return val
                
                # Check words below
                below_words = [pw for pw in page_words if pw[1] > curr_y and abs(pw[0] - line[0][0]) < 100 and pw[1] - curr_y < 45]
                if below_words:
                    below_words.sort(key=lambda x: (x[1], x[0]))
                    val = " ".join([pw[4] for pw in below_words]).strip()
                    val = re.sub(r'^[:\- ]+', '', val).strip()
                    if val and len(val) > 1: return val
    return None

def extract_metadata(first_page_text, page_words=None):
    """
    Hybrid Universal Metadata Extraction.
    Combines high-reliability keywords with layout-agnostic KVP discovery.
    """
    metadata = {
        "Bank Name": "Not Found",
        "Account Holder Name": "Not Found",
        "Account Number": "Not Found",
        "IFSC": "Not Found",
        "MICR": "Not Found",
        "Branch": "Not Found",
        "Statement Date": "Not Found",
        "Statement Period": "Not Found"
    }

    if not first_page_text or not page_words: return metadata
    first_page_upper = first_page_text.upper()
    
    # 1. Bank Identification (Name and IFSC-based)
    # Search top of page for full bank names first (highest priority)
    # Expand header area for logo-based bank identification
    header_area = first_page_text[:2500].upper()
    for bid, config in BANK_CONFIG.items():
        if config["name"].upper() in header_area:
            metadata["Bank Name"] = config["name"]
            break
    
    # IFSC fallback for Bank Name
    ifsc_m = re.search(r'\b([A-Z]{4})0[A-Z0-9]{6}\b', first_page_upper)
    if ifsc_m:
        metadata["IFSC"] = ifsc_m.group(0)
        if metadata["Bank Name"] == "Not Found":
            bank_code = ifsc_m.group(1)
            if bank_code in BANK_CONFIG: metadata["Bank Name"] = BANK_CONFIG[bank_code]["name"]
            else: metadata["Bank Name"] = f"Bank ({bank_code})"
    
    # Canara/Indian Bank Special Check (Commonly AJVPG/BXTPR in logo/text)
    if metadata["Bank Name"] == "Not Found":
        if "AJVPG" in header_area:
            if "INDIAN" in header_area: metadata["Bank Name"] = "Indian Bank"
            elif "CANARA" in header_area: metadata["Bank Name"] = "Canara Bank"
            else: metadata["Bank Name"] = "Indian Bank" # Fallback if AJVPG found
        elif "INDIAN BANK" in header_area:
            metadata["Bank Name"] = "Indian Bank"
        elif "CANARA" in header_area:
            metadata["Bank Name"] = "Canara Bank"

    # 2. Strategy A: Coordinate-Aware Keyword Search (Reliable for SBI/KVB/HDFC)
    targets = {
        "Account Holder Name": HEADERS["ACCOUNT_HOLDER"],
        "Account Number": HEADERS["ACCOUNT_NUMBER"],
        "Branch": HEADERS["BRANCH"],
        "Statement Date": HEADERS["STATEMENT_DATE"],
        "IFSC": HEADERS["IFSC"],
        "MICR": HEADERS["MICR"]
    }
    
    for field, labels in targets.items():
        val = extract_metadata_from_coords(page_words, labels)
        if val and metadata[field] == "Not Found":
            metadata[field] = val

    # 3. Strategy B: Colon-based KVP Discovery (Supplemental for SCBL/Unknowns)
    lines = []
    curr_y = -1
    curr_line = []
    for w in sorted(page_words, key=lambda x: (x[1], x[0])):
        if abs(w[1] - curr_y) > 4:
            if curr_line: lines.append(curr_line)
            curr_line = [w]; curr_y = w[1]
        else: curr_line.append(w)
    if curr_line: lines.append(curr_line)

    for i, line in enumerate(lines):
        line_text = " ".join([w[4] for w in line])
        if ":" in line_text:
            parts = line_text.split(":", 1)
            k_raw = parts[0].strip().upper()
            v_raw = parts[1].strip()
            if not v_raw and i+1 < len(lines): v_raw = " ".join([w[4] for w in lines[i+1]]).strip()
            
            # Map discovered KVP to metadata
            for field, keywords in targets.items():
                if any(kw.upper() in k_raw for kw in keywords if len(kw) > 3):
                    if metadata[field] == "Not Found" and len(v_raw) > 1:
                        metadata[field] = v_raw

    # 4. Strategy C: Pure Heuristics for Holder and Account
    # Holder Name Priority: Search for MR/MRS/MS in top area
    if metadata["Account Holder Name"] == "Not Found" or len(metadata["Account Holder Name"]) > 100:
        for line in lines[2:15]: # Skip very top header
            text = " ".join([w[4] for w in line]).strip()
            if text.upper().startswith(("MR ", "MRS ", "MS ", "DR ")):
                metadata["Account Holder Name"] = text; break

    # Account Number: 9-18 digit string in top 35% of page
    if metadata["Account Number"] == "Not Found":
        # Strategy: find all 9-18 digit numbers, but prioritize those NOT starting with 91 or looking like mobile numbers
        p_accs = re.findall(r'\b\d{9,18}\b', first_page_text[:1200])
        if p_accs:
            # Filter out common Indian mobile number patterns (10 digits starting with 6-9, or 12 digits starting with 91)
            # and common CIF/Customer ID labels
            refined_accs = []
            for acc in p_accs:
                is_mobile = (re.match(r'^[6-9]\d{9}$', acc) or re.match(r'^91[6-9]\d{9}$', acc))
                # Check surrounding text for 'CIF', 'MOBILE', 'PHONE' within a few chars
                # We can't easily do coordinate search here without page_words context, but we can do string search
                acc_idx = first_page_text.find(acc)
                context = first_page_text[max(0, acc_idx-20):acc_idx].upper()
                is_cif_or_phone = any(x in context for x in ["CIF", "MOBILE", "PHONE", "TEL"])
                
                if not is_mobile and not is_cif_or_phone:
                    refined_accs.append(acc)
            
            if refined_accs:
                metadata["Account Number"] = refined_accs[0]
            else:
                metadata["Account Number"] = p_accs[0] # Fallback if only mobile-like numbers found

    # 5. Final Cleaning and Validation
    account_num = metadata.get("Account Number", "Not Found")

    # If a parsed account candidate is invalid (e.g., date string), clear it
    if account_num != "Not Found":
        cleaned = clean_account_number(account_num)
        if cleaned == "Not Found":
            metadata["Account Number"] = "Not Found"

    if metadata["Account Number"] == "Not Found":
        # Check explicit Account No phrases in full text (common in many statements)
        account_match = re.search(r"(?:Account\s*Number|Account\s*No|A/c\s*No|A/c\s*Number|Account\s*No\.|Account\s*No\s*:)\s*[:\-\s]*([0-9]{9,18})", first_page_text, flags=re.I)
        if account_match:
            metadata["Account Number"] = account_match.group(1)
        else:
            # fallback to first strong numeric candidate from text
            candidates = re.findall(r"\b[0-9]{9,18}\b", first_page_text)
            for cand in candidates:
                if re.match(r'^(91[6-9][0-9]{9}|[6-9][0-9]{9})$', cand):
                    continue
                if len(cand) >= 9:
                    metadata["Account Number"] = cand
                    break

    if metadata["Account Number"] != "Not Found":
        metadata["Account Number"] = clean_account_number(metadata["Account Number"])

    if metadata["Account Holder Name"] != "Not Found":
        # Clean up appended noise
        metadata["Account Holder Name"] = re.split(r'CIF|Address|Acc\.No|Statement|Date|Branch', metadata["Account Holder Name"], flags=re.I)[0].strip()

    return metadata

def is_bank_statement_structure(page_words):
    """
    Universal Structural Scan (Simulated Offline ML Model).
    Identifies bank statements by detecting vertical pillars of Dates and Amounts.
    """
    if not page_words or len(page_words) < 20: return False
    
    # 1. Define vertical bins (0 to 600 pts, width 50)
    bins = [{"dates": 0, "amounts": 0} for _ in range(12)]
    from .parser import is_date
    
    for w in page_words:
        x_mid = (w[0] + w[2]) / 2
        bin_idx = int(x_mid / 50)
        if bin_idx < 0 or bin_idx >= 12: continue
        
        text = w[4].replace(",", "")
        # Date Pattern
        if is_date(text):
            bins[bin_idx]["dates"] += 1
        # Amount Pattern (Decimal with dots or DR/CR)
        elif text.upper() in ["DR", "CR"] or ("." in text and re.search(r'\d+\.\d{2}', text)):
            bins[bin_idx]["amounts"] += 1
            
    # 2. Probability Scoring
    has_date_pillar = any(b["dates"] >= 4 for b in bins)
    has_amount_pillar = any(b["amounts"] >= 5 for b in bins)
    
    # If a page has a "pillar" of dates and a "pillar" of amounts, it's 95%+ a statement
    return has_date_pillar and has_amount_pillar

def clean_account_number(val):
    if not val: return "Not Found"
    # Basic numeric cleaning
    num = re.sub(r'[^0-9]', '', val)
    if not num: return "Not Found"
    
    # Precision Truncation: 
    # If it's too long (>18), it often merged with dates like DDMMYYYY (8 chars)
    # 15 digits + 8 + 8 = 31. This logic strips those dates.
    if len(num) > 18:
        # Pattern for common date strings (01042024 etc)
        date_p = r'(?:0[1-9]|[12][0-9]|3[01])(?:0[1-9]|1[012])(?:19|20)\d\d'
        dates = re.findall(date_p, num)
        if dates:
            # Re-check where the first date starts in the string
            # and truncate everything after it.
            first_dt = dates[0]
            num = num.split(first_dt)[0]
    
    # If still > 18 digits, take the first 16 (most common max Indian bank length)
    if len(num) > 18:
        num = num[:16]
        
    return num if len(num) >= 9 else "Not Found"

BANK_CONFIG = {
    "SBIN": {"name": "State Bank of India"},
    "SCBL": {"name": "Standard Chartered Bank"},
    "KVBL": {"name": "Karur Vysya Bank"},
    "HDFC": {"name": "HDFC Bank"},
    "ICIC": {"name": "ICICI Bank"},
    "AXIS": {"name": "Axis Bank"},
    "KKBK": {"name": "Kotak Mahindra Bank"},
    "FDRL": {"name": "Federal Bank"},
    "IDFB": {"name": "IDFC First Bank"},
    "INDB": {"name": "IndusInd Bank"},
    "KARB": {"name": "Karnataka Bank"},
    "RBL": {"name": "RBL Bank"},
    "SIB": {"name": "South Indian Bank"},
    "TMBL": {"name": "Tamilnad Mercantile Bank"},
    "BARB": {"name": "Bank of Baroda"},
    "UBIN": {"name": "Union Bank of India"},
    "CNRB": {"name": "Canara Bank"},
    "IDIB": {"name": "Indian Bank"},
    "INDIAN": {"name": "Indian Bank"},
    "CANARA": {"name": "Canara Bank"},
    "KARA": {"name": "Karnataka Bank"},
    "PSIB": {"name": "Punjab & Sind Bank"}
}
