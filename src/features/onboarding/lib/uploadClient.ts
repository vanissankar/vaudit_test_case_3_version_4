"use client";

import { api } from "@/lib/axios";
import type { UploadedFile, UploadStatus } from "@/store/useOnboardingStore";

export type UploadKind = "form26as" | "tis" | "bank" | "loan";

export type UploadResponse = {
  file: UploadedFile;
  status: UploadStatus;
  derived?: Record<string, unknown>;
};

function toUploadedFile(file: File): UploadedFile {
  return {
    name: file.name,
    size: file.size,
    type: file.type || "application/octet-stream",
    lastModified: file.lastModified ?? Date.now(),
    uploadedAt: new Date().toISOString()
  };
}

export async function requestUploadUrl(kind: UploadKind) {
  const res = await api.post<{ uploadId: string; uploadUrl: string }>("/api/uploads/presign", { kind });
  return res.data;
}

export async function uploadAndSave({
  clientId,
  kind,
  file,
  onProgress
}: {
  clientId: string;
  kind: UploadKind;
  file: File;
  onProgress?: (progress: number) => void;
}): Promise<UploadResponse> {
  const { uploadId } = await requestUploadUrl(kind);

  // Simulate a realistic progress bar while the server parses/saves metadata.
  let progress = 0;
  let cancelled = false;
  const tick = () =>
    new Promise<void>((resolve) => {
      const started = Date.now();
      const interval = setInterval(() => {
        if (cancelled) {
          clearInterval(interval);
          resolve();
          return;
        }
        const elapsed = Date.now() - started;
        const next = Math.min(75, Math.round((elapsed / 1500) * 75));
        if (next > progress) {
          progress = next;
          onProgress?.(progress);
        }
        if (elapsed > 1600) {
          clearInterval(interval);
          resolve();
        }
      }, 80);
    });

  await tick();

  const form = new FormData();
  form.append("clientId", clientId);
  form.append("kind", kind);
  form.append("uploadId", uploadId);
  form.append("file", file);

  const res = await api.post<UploadResponse>("/api/uploads/upload", form, {
    headers: { "Content-Type": "multipart/form-data" }
  });

  onProgress?.(100);
  return { ...res.data, file: res.data.file ?? toUploadedFile(file) };
}

