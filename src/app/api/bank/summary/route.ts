import { NextResponse } from "next/server";

import { readClientMeta, writeClientMeta } from "@/server/vauditStorage";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { clientId?: string };
    const clientId = String(body?.clientId ?? "");
    if (!clientId) return NextResponse.json({ ok: false, message: "clientId is required" }, { status: 400 });

    const meta = readClientMeta<any>(clientId) ?? {};
    meta.bank = meta.bank ?? {};

    if (!meta.bank.highlights) {
      return NextResponse.json({ ok: false, message: "Highlights not available. Extract first." }, { status: 400 });
    }

    const totalCredits = (meta.bank.highlights ?? []).reduce((s: number, h: any) => s + Number(h.totalCredits ?? 0), 0);
    const totalDebits = (meta.bank.highlights ?? []).reduce((s: number, h: any) => s + Number(h.totalDebits ?? 0), 0);
    const closingBalance = totalCredits - totalDebits;

    meta.bank.summary = {
      generatedAt: new Date().toISOString(),
      totalCredits,
      totalDebits,
      closingBalance
    };

    writeClientMeta(clientId, meta);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ ok: false, message: e?.message ?? "Summary failed" }, { status: 500 });
  }
}

