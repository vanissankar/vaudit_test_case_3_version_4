import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

import { clientUploadDir, readClientMeta, writeClientMeta } from "@/server/vauditStorage";
import { deriveBankHighlights } from "@/server/bankMock";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { clientId?: string; ay?: string };
    const clientId = String(body?.clientId ?? "");
    const ay = String(body?.ay ?? "");
    if (!clientId) {
      return NextResponse.json({ ok: false, message: "clientId is required" }, { status: 400 });
    }
    const effectiveAy = ay || "2024-25";

    const meta = readClientMeta<any>(clientId);
    const bankUploadsRaw = meta?.uploads?.bank;
    const bankUploads = Array.isArray(bankUploadsRaw) ? bankUploadsRaw : bankUploadsRaw ? [bankUploadsRaw] : [];
    if (bankUploads.length === 0) {
      return NextResponse.json({ ok: false, message: "Bank upload not found. Upload statement PDFs first." }, { status: 400 });
    }

    const uploadDir = clientUploadDir(clientId);
    const kindDir = path.join(uploadDir, "bank");

    // Proxy to the Python FastAPI extractor in `vaudit_test_case_3_version`.
    // You must run it separately (default: http://localhost:8000).
    const pyBase = process.env.PYTHON_BANK_API_BASE_URL ?? "http://localhost:8000";

    const useMockFallback = process.env.VAUDIT_BANK_USE_MOCK_FALLBACK
      ? process.env.VAUDIT_BANK_USE_MOCK_FALLBACK === "true"
      : true;

    try {
      const form = new FormData();
      form.append("ay", effectiveAy);
      for (const u of bankUploads) {
        const originalName = String(u?.file?.name ?? "bank.pdf");
        const uploadId = String(u?.uploadId ?? "");
        const storedFileName = uploadId ? `${uploadId}-${originalName}` : originalName;
        const filePath = path.join(kindDir, storedFileName);
        if (!fs.existsSync(filePath)) {
          return NextResponse.json({ ok: false, message: `Stored uploaded file not found: ${originalName}` }, { status: 404 });
        }
        const buffer = fs.readFileSync(filePath);
        const blobType = String(u?.file?.type ?? "application/pdf");
        const blob = new Blob([buffer], { type: blobType });
        form.append("files", blob, originalName);
      }

      const resp = await fetch(`${pyBase}/process`, {
        method: "POST",
        body: form
      });

      const data = await resp.json();
      const okStatus = data?.status === "success" || data?.status === "partial_success";
      if (!resp.ok || !okStatus) {
        throw new Error(data?.detail ?? data?.message ?? `Python service error (${resp.status})`);
      }

      const highlights =
        (data?.results ?? []).map((r: any) => ({
          rowId: String(r.row_id ?? `row:${r.account_no ?? r.account_no ?? Math.random()}`),
          bankName: String(r.bank ?? ""),
          accNo: String(r.account_no ?? ""),
          totalCredits: r.total_credit === null || r.total_credit === undefined ? null : Number(r.total_credit),
          totalDebits: r.total_debit === null || r.total_debit === undefined ? null : Number(r.total_debit),
          closingBalance: r.final_balance === null || r.final_balance === undefined ? null : Number(r.final_balance),
          status: String(r.status ?? "Processed"),
          sourceFile: r.source_file ? String(r.source_file) : null,
          sourceFiles: Array.isArray(r.source_files) ? r.source_files.map((x: any) => String(x)) : null
        })) ?? [];

      meta.bank = meta.bank ?? {};
      meta.bank.highlights = highlights;
      meta.bank.extractedAt = new Date().toISOString();
      writeClientMeta(clientId, meta);

      return NextResponse.json(
        { ok: true, source: "python", highlights, python: { job_id: data?.job_id ?? null } },
        { status: 200 }
      );
    } catch (e: any) {
      if (!useMockFallback) {
        return NextResponse.json(
          {
            ok: false,
            message:
              `Failed to run bank extraction via Python service. ` +
              `Make sure it is running at ${pyBase} and accessible from this Next server. ` +
              `Original error: ${e?.message ?? "Unknown error"}`
          },
          { status: 502 }
        );
      }

      const pythonError = String(e?.message ?? "Unknown error");

      // Fallback summary: aggregate mock across all uploaded PDFs.
      const highlightsByAcc = new Map<string, any>();
      for (const u of bankUploads) {
        const originalName = String(u?.file?.name ?? "bank.pdf");
        const fileSize = Number(u?.file?.size ?? 0);
        for (const h of deriveBankHighlights(originalName, fileSize)) {
          const key = String(h.accNo);
          const prev = highlightsByAcc.get(key);
          if (!prev) highlightsByAcc.set(key, h);
          else {
            highlightsByAcc.set(key, {
              ...prev,
              totalCredits: prev.totalCredits + h.totalCredits,
              totalDebits: prev.totalDebits + h.totalDebits,
              closingBalance: prev.closingBalance + h.closingBalance
            });
          }
        }
      }
      const highlights = Array.from(highlightsByAcc.values());
      meta.bank = meta.bank ?? {};
      meta.bank.highlights = highlights;
      meta.bank.extractedAt = new Date().toISOString();
      writeClientMeta(clientId, meta);
      return NextResponse.json({ ok: true, source: "mock", highlights, pythonError }, { status: 200 });
    }
  } catch (e: any) {
    return NextResponse.json({ ok: false, message: e?.message ?? "Extract failed" }, { status: 500 });
  }
}

