import { NextResponse } from "next/server";
import crypto from "crypto";
import { writeClientMeta } from "@/server/vauditStorage";

export async function POST() {
  const clientId = `cl-${crypto.randomUUID().slice(0, 8)}`;
  writeClientMeta(clientId, {
    createdAt: new Date().toISOString(),
    status: "New"
  });
  return NextResponse.json({ clientId }, { status: 200 });
}

