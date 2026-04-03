# Universal Bank Statement Extractor (Universal Phaser)

A truly universal, layout-agnostic bank statement extraction engine capable of processing any PDF statement without hardcoded rules. The system uses dynamic table parsing and spatial Key-Value Pair (KVP) discovery to extract metadata and transaction data from diverse bank formats with high precision.

## Features
- **Truly Universal**: No bank-specific code or hardcoded regex needed for new formats.
- **Dynamic Table Parsing**: Automatically detects column headers and boundaries (midpoint-based zones).
- **Multi-line Header Support**: Corrects split-line headers (e.g., KVB).
- **Hybrid Metadata Extraction**: Combines high-reliability coordinate-aware keyword search with layout-agnostic KVP discovery.
- **Summary Precision**: Automatically identifies and filters "Balance Forward" rows to prevent double-counting in credit/debit totals.
- **High Performance**: Uses ThreadPoolExecutor for multi-threaded processing of multiple PDFs.

## Project Structure
- `engine/`: Core logic (parser, detector, exporter).
- `main.py`: Main entry point (multi-threaded).
- `input/`: PDF input directory.
- `output/`: Extraction results.

## Usage

### Option 1: Web UI (Recommended)
1. Start the Backend:
   ```bash
   python3 app.py
   ```
2. Start the Frontend (in `frontend/` directory):
   ```bash
   cd frontend && npm run dev
   ```
3. Open your browser to the provided URL (usually `http://localhost:5173`).

### Option 2: Terminal Mode
1. Run the interactive extractor:
   ```bash
   python3 main.py
   ```
2. Follow the on-screen prompts for AY and file paths.

## Dependencies
- `PyMuPDF (fitz)`
- `pandas`
- `openpyxl`
- `xlsxwriter`
