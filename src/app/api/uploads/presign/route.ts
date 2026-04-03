import { NextResponse } from "next/server";
import crypto from "crypto";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { kind?: string };
    const kind = String(body?.kind ?? "");
    if (!kind) {
      return NextResponse.json({ uploadId: "", uploadUrl: "", error: "kind is required" }, { status: 400 });
    }
    const uploadId = crypto.randomUUID();
    const uploadUrl = "/api/uploads/upload";
    return NextResponse.json({ uploadId, uploadUrl });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Failed to presign" }, { status: 500 });
  }
}

