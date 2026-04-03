"use client";

import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileDropzone } from "@/features/onboarding/components/FileDropzone";
import { uploadAndSave, type UploadKind } from "@/features/onboarding/lib/uploadClient";
import { buildTdsReconciliation } from "@/features/onboarding/lib/tds";
import { useOnboardingStore, type FormUpload } from "@/store/useOnboardingStore";

type UploadBoxKind = "form26as" | "tis";

export function DocumentUploadBox({
  clientId,
  kind,
  title,
  description,
  supportedAccept,
  uploadKindForApi
}: {
  clientId: string;
  kind: UploadBoxKind;
  title: string;
  description: string;
  supportedAccept: string; // accept attribute
  uploadKindForApi: UploadKind; // API upload kind
}) {
  const upload = useOnboardingStore((s) => {
    if (kind === "form26as") return s.byClientId[clientId]?.uploads.form26as;
    return s.byClientId[clientId]?.uploads.tis;
  });
  const setStore = useOnboardingStore.setState;

  const [uploadError, setUploadError] = useState<string | null>(null);

  const statusBadge = useMemo(() => {
    const st = upload?.status ?? "pending";
    if (st === "completed") return { text: "Completed", variant: "success" as const };
    if (st === "uploading") return { text: "Uploading", variant: "warning" as const };
    if (st === "error") return { text: "Error", variant: "danger" as const };
    return { text: "Pending", variant: "secondary" as const };
  }, [upload?.status]);

  const headerRight = (
    <Badge variant={statusBadge.variant} className="text-[11px]">
      {statusBadge.text}
    </Badge>
  );

  const onFile = async (file: File) => {
    setUploadError(null);
    setStore((state) => {
      const current = state.byClientId[clientId];
      if (!current) return state;
      const next: FormUpload =
        kind === "bank"
          ? current.bankDetails.upload
          : kind === "form26as"
            ? current.uploads.form26as
            : current.uploads.tis;

      const updated: FormUpload = {
        ...next,
        status: "uploading",
        progress: 0,
        errorMessage: undefined
      };

      const nextClient = {
        ...current,
        uploads: {
          ...current.uploads,
          ...(kind === "form26as" ? { form26as: updated } : {}),
          ...(kind === "tis" ? { tis: updated } : {})
        },
        bankDetails: {
          ...current.bankDetails,
          ...(kind === "bank" ? { upload: { ...updated, supportedFormats: current.bankDetails.upload.supportedFormats } } : {})
        }
      };

      return {
        ...state,
        byClientId: {
          ...state.byClientId,
          [clientId]: nextClient
        }
      };
    });

    try {
      const res = await uploadAndSave({
        clientId,
        kind: uploadKindForApi,
        file,
        onProgress: (p) => {
          setStore((state) => {
            const current = state.byClientId[clientId];
            if (!current) return state;
            if (kind === "form26as") {
              return {
                ...state,
                byClientId: {
                  ...state.byClientId,
                  [clientId]: {
                    ...current,
                    uploads: {
                      ...current.uploads,
                      form26as: { ...current.uploads.form26as, progress: p }
                    }
                  }
                }
              };
            }
            return {
              ...state,
              byClientId: {
                ...state.byClientId,
                [clientId]: {
                  ...current,
                  uploads: {
                    ...current.uploads,
                    tis: { ...current.uploads.tis, progress: p }
                  }
                }
              }
            };
          });
        }
      });

      setStore((state) => {
        const current = state.byClientId[clientId];
        if (!current) return state;

        const completedUpload: FormUpload = {
          status: "completed",
          progress: 100,
          file: res.file,
          derived: res.derived
        };

        const nextClient =
          kind === "form26as"
            ? {
                ...current,
                uploads: { ...current.uploads, form26as: completedUpload }
              }
            : {
                ...current,
                uploads: { ...current.uploads, tis: completedUpload }
              };

        const nextTds =
          buildTdsReconciliation({
            form26as: nextClient.uploads.form26as,
            tis: nextClient.uploads.tis
          });

        return {
          ...state,
          byClientId: {
            ...state.byClientId,
            [clientId]: {
              ...nextClient,
              tdsReconciliation: nextTds
            }
          }
        };
      });
    } catch (e: any) {
      setUploadError(e?.message ?? "Upload failed");
      setStore((state) => {
        const current = state.byClientId[clientId];
        if (!current) return state;
        const nextError: FormUpload = {
          status: "error",
          progress: 0,
          file: null,
          errorMessage: String(e?.message ?? "Upload failed")
        };
        return {
          ...state,
          byClientId: {
            ...state.byClientId,
            [clientId]:
              kind === "form26as"
                ? { ...current, uploads: { ...current.uploads, form26as: nextError } }
                : { ...current, uploads: { ...current.uploads, tis: nextError } }
          }
        };
      });
    }
  };

  return (
    <Card className="border-border bg-background">
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <div className="mt-1 text-xs text-muted">{description}</div>
        </div>
        {headerRight}
      </CardHeader>
      <CardContent className="pt-0">
        <div className="grid gap-4 md:grid-cols-2">
          <FileDropzone accept={supportedAccept} onFile={onFile} maxSizeBytes={10 * 1024 * 1024} />

          <div className="rounded-md border border-border bg-background p-4">
            {upload?.file ? (
              <div className="space-y-3">
                <div className="text-xs text-muted">Uploaded File</div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium">{upload.file.name}</div>
                    <div className="text-xs text-muted">{Math.round(upload.file.size / 1024)} KB</div>
                  </div>
                  <Badge variant="secondary">{Math.round(upload.progress)}%</Badge>
                </div>

                {upload.derived && (
                  <div className="pt-2 text-xs text-muted">
                    Ready for data extraction
                  </div>
                )}

                {uploadError ? <div className="text-xs text-red-700">{uploadError}</div> : null}
              </div>
            ) : (
              <div className="text-sm text-muted">
                No file uploaded yet. Supported formats will be validated automatically.
              </div>
            )}

            {upload?.status === "uploading" ? (
              <div className="mt-3">
                <div className="text-xs text-muted">Uploading... {Math.round(upload.progress)}%</div>
                <div className="mt-2 h-2 w-full rounded-full bg-muted/60">
                  <div
                    className="h-2 rounded-full bg-foreground"
                    style={{ width: `${upload.progress}%` }}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

