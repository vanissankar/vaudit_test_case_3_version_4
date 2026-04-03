import { NextResponse } from "next/server";
import path from "path";
import fs from "fs";

import { clientUploadDir, readClientMeta, writeClientMeta } from "@/server/vauditStorage";
import { deriveTdsFromFile } from "@/server/tdsMock";
import { deriveBankHighlights } from "@/server/bankMock";

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const clientId = String(form.get("clientId") ?? "");
    const kind = String(form.get("kind") ?? "");
    const uploadId = String(form.get("uploadId") ?? "");
    const file = form.get("file") as any;

    if (!clientId || !kind || !uploadId || !file) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const originalName = String(file.name ?? "upload.bin");
    const size = Number(file.size ?? 0);
    const type = String(file.type ?? "application/octet-stream");
    const lastModified = Number(file.lastModified ?? Date.now());

    const buffer = Buffer.from(await file.arrayBuffer());

    const baseDir = clientUploadDir(clientId);
    const kindDir = path.join(baseDir, kind);
    if (!fs.existsSync(kindDir)) fs.mkdirSync(kindDir, { recursive: true });

    const safeName = `${uploadId}-${originalName}`.replaceAll("..", "");
    const filePath = path.join(kindDir, safeName);
    fs.writeFileSync(filePath, buffer);

    const uploadedFile = {
      name: originalName,
      size,
      type,
      lastModified,
      uploadedAt: new Date().toISOString()
    };

    const meta = readClientMeta<any>(clientId) ?? { createdAt: new Date().toISOString(), uploads: {} };

    if (kind === "form26as" || kind === "tis") {
      const derivedTds = deriveTdsFromFile(kind, originalName, size);
      meta.uploads = meta.uploads ?? {};
      meta.uploads[kind] = { file: uploadedFile, uploadId, derived: { tds: derivedTds } };

      writeClientMeta(clientId, meta);

      return NextResponse.json({
        file: uploadedFile,
        status: "completed",
        derived: { tds: derivedTds }
      });
    }

    if (kind === "bank") {
      // For bank, we store file meta; extract route computes highlights.
      meta.uploads = meta.uploads ?? {};
      meta.uploads.bank = meta.uploads.bank ?? [];
      if (!Array.isArray(meta.uploads.bank)) meta.uploads.bank = [meta.uploads.bank];
      meta.uploads.bank.push({ file: uploadedFile, uploadId, derived: { hint: "stored" } });
      writeClientMeta(clientId, meta);

      return NextResponse.json({
        file: uploadedFile,
        status: "completed",
        derived: { stored: true }
      });
    }

    if (kind === "loan") {
      meta.uploads = meta.uploads ?? {};
      meta.uploads.loan = meta.uploads.loan ?? [];
      meta.uploads.loan.push({ file: uploadedFile, uploadId });
      writeClientMeta(clientId, meta);
      return NextResponse.json({ file: uploadedFile, status: "completed", derived: {} });
    }

    return NextResponse.json({ file: uploadedFile, status: "completed", derived: {} });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Upload failed" }, { status: 500 });
  }
}

