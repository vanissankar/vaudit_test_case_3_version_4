import { NextResponse } from "next/server";
import { readClientMeta, writeClientMeta } from "@/server/vauditStorage";

const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

function isNonEmptyString(v: unknown) {
  return typeof v === "string" && v.trim().length > 0;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { clientId?: string; payload?: any };
    const clientId = String(body?.clientId ?? "");
    const payload = body?.payload ?? {};
    if (!clientId) return NextResponse.json({ ok: false, message: "clientId is required" }, { status: 400 });

    const clientDetails = payload.clientDetails ?? {};
    const uploads = payload.uploads ?? {};
    const bankDetails = payload.bankDetails ?? {};
    const businessExpenses = payload.businessExpenses?.items ?? [];
    const loanDetails = payload.loanDetails ?? {};
    const amortisation = payload.amortisation ?? {};
    const submission = payload.submission ?? {};
    const tdsReconciliation = payload.tdsReconciliation ?? {};

    const clientOk = panRegex.test(String(clientDetails.panNumber ?? "")) && isNonEmptyString(clientDetails.dateOfBirth) && isNonEmptyString(clientDetails.assessmentYear);
    const formUploadsOk = uploads.form26as?.status === "completed" && uploads.tis?.status === "completed";
    const tdsOk = Array.isArray(tdsReconciliation.rows) && tdsReconciliation.rows.length > 0;
    const bankOk = bankDetails.extractStatus === "ready" && Array.isArray(bankDetails.highlights) && bankDetails.highlights.length > 0;
    const expensesOk =
      Array.isArray(businessExpenses) &&
      businessExpenses.length > 0 &&
      businessExpenses.every((e: any) => typeof e.amount === "number" && Number.isFinite(e.amount) && e.amount >= 0);
    const loansOk = loanDetails.hasLoans === "no" ? Array.isArray(loanDetails.loans) && loanDetails.loans.length === 0 : Array.isArray(loanDetails.loans) && loanDetails.loans.length > 0;
    const amortOk = loanDetails.hasLoans === "no" ? true : Array.isArray(amortisation.rows) && amortisation.rows.length > 0;
    const finalOk = submission.declarationAccepted === true;

    if (!clientOk) return NextResponse.json({ ok: false, message: "Client details are incomplete or invalid." }, { status: 400 });
    if (!formUploadsOk) return NextResponse.json({ ok: false, message: "Form uploads must be completed (Form 26AS + Form TIS)." }, { status: 400 });
    if (!tdsOk) return NextResponse.json({ ok: false, message: "TDS summary is incomplete." }, { status: 400 });
    if (!bankOk) return NextResponse.json({ ok: false, message: "Bank details must be extracted and available." }, { status: 400 });
    if (!expensesOk) return NextResponse.json({ ok: false, message: "Business expenses must be filled with valid amounts." }, { status: 400 });
    if (!loansOk) return NextResponse.json({ ok: false, message: "Loan details are incomplete." }, { status: 400 });
    if (!amortOk) return NextResponse.json({ ok: false, message: "Loan amortisation summary is incomplete." }, { status: 400 });
    if (!finalOk) return NextResponse.json({ ok: false, message: "Declaration must be accepted." }, { status: 400 });

    const meta = readClientMeta<any>(clientId) ?? { createdAt: new Date().toISOString() };
    meta.status = "Submitted";
    meta.submittedAt = new Date().toISOString();
    meta.submittedPayload = { ...payload, submittedAt: meta.submittedAt };
    writeClientMeta(clientId, meta);

    return NextResponse.json({ ok: true, submittedAt: meta.submittedAt }, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ ok: false, message: e?.message ?? "Submission failed" }, { status: 500 });
  }
}

