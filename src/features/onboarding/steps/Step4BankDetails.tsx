"use client";

import { useMemo, useState } from "react";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { StepFooter } from "@/features/onboarding/components/StepFooter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FileDropzone } from "@/features/onboarding/components/FileDropzone";
import { api } from "@/lib/axios";
import type { BankFinancialHighlights } from "@/store/useOnboardingStore";

function fyFromAy(ay: string) {
  const start = Number(String(ay ?? "").split("-")[0]);
  if (!Number.isFinite(start)) return "2024-25";
  return `${start - 1}-${String(start).slice(-2)}`;
}

export default function Step4BankDetails({ clientId }: { clientId: string }) {
  const setStep = useOnboardingStore((s) => s.setStep);
  const bankDetails = useOnboardingStore((s) => s.byClientId[clientId]?.bankDetails);
  const uploads = bankDetails?.uploads ?? [];
  const clientDetails = useOnboardingStore((s) => s.byClientId[clientId]?.clientDetails);

  const [localUploading, setLocalUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pythonFallbackReason, setPythonFallbackReason] = useState<string | null>(null);
  const [fyInput, setFyInput] = useState(
    clientDetails?.financialYear || fyFromAy(clientDetails?.assessmentYear ?? "2025-26")
  );

  const hasCompletedUpload = uploads.length > 0 && uploads.every((u) => u.status === "completed");
  const canExtract = hasCompletedUpload && !localUploading;
  const canNext = bankDetails?.extractStatus === "ready";

  const highlights = bankDetails?.highlights ?? [];
  const sourceListByAccount = useMemo(() => {
    return highlights.map((h) => ({
      key: h.rowId,
      account: h.accNo || "Unknown",
      bank: h.bankName || "Unknown",
      sources:
        h.sourceFiles?.length
          ? h.sourceFiles
          : h.sourceFile
            ? [h.sourceFile]
            : []
    }));
  }, [highlights]);

  const supported = [
    { label: "PDF", value: ".pdf" }
  ];

  const onExtract = async () => {
    setError(null);
    setPythonFallbackReason(null);
    if (!/^\d{4}-\d{2}$/.test(fyInput)) {
      setError("Financial Year must be in YYYY-YY format (e.g., 2024-25).");
      return;
    }
    setLocalUploading(true);
    useOnboardingStore.setState((state) => {
      const current = state.byClientId[clientId];
      if (!current) return state;
      return {
        ...state,
        byClientId: {
          ...state.byClientId,
          [clientId]: {
            ...current,
            bankDetails: {
              ...current.bankDetails,
              extractStatus: "extracting"
            }
          }
        }
      };
    });
    try {
      const res = await api.post<{
        highlights: BankFinancialHighlights[];
        source?: "python" | "mock";
        python?: { job_id?: string | null };
        pythonError?: string;
      }>("/api/bank/extract", {
        clientId,
        // Python extractor expects FY window in YYYY-YY format.
        ay: fyInput
      });
      if (res.data.source === "mock" && res.data.pythonError) {
        setPythonFallbackReason(res.data.pythonError);
      }
      useOnboardingStore.setState((state) => {
        const current = state.byClientId[clientId];
        if (!current) return state;
        return {
          ...state,
          byClientId: {
            ...state.byClientId,
            [clientId]: {
              ...current,
              bankDetails: {
                ...current.bankDetails,
                highlights: res.data.highlights,
                extractStatus: "ready",
                lastExtractSource: res.data.source ?? null,
                pythonJobId: res.data.source === "python" ? (res.data.python?.job_id ?? null) : null
              }
            }
          }
        };
      });
    } catch (e: any) {
      setError(e?.message ?? "Extract failed");
      useOnboardingStore.setState((state) => {
        const current = state.byClientId[clientId];
        if (!current) return state;
        return {
          ...state,
          byClientId: {
            ...state.byClientId,
            [clientId]: {
              ...current,
              bankDetails: {
                ...current.bankDetails,
                extractStatus: "error",
                lastExtractSource: null,
                pythonJobId: null
              }
            }
          }
        };
      });
    } finally {
      setLocalUploading(false);
    }
  };

  const onGenerateSummary = async () => {
    setError(null);
    setLocalUploading(true);
    useOnboardingStore.setState((state) => {
      const current = state.byClientId[clientId];
      if (!current) return state;
      return {
        ...state,
        byClientId: {
          ...state.byClientId,
          [clientId]: {
            ...current,
            bankDetails: {
              ...current.bankDetails,
              summaryStatus: "generating"
            }
          }
        }
      };
    });
    try {
      await api.post("/api/bank/summary", { clientId });
      useOnboardingStore.setState((state) => {
        const current = state.byClientId[clientId];
        if (!current) return state;
        return {
          ...state,
          byClientId: {
            ...state.byClientId,
            [clientId]: {
              ...current,
              bankDetails: {
                ...current.bankDetails,
                summaryStatus: "ready"
              }
            }
          }
        };
      });
    } catch (e: any) {
      setError(e?.message ?? "Generate summary failed");
      useOnboardingStore.setState((state) => {
        const current = state.byClientId[clientId];
        if (!current) return state;
        return {
          ...state,
          byClientId: {
            ...state.byClientId,
            [clientId]: {
              ...current,
              bankDetails: {
                ...current.bankDetails,
                summaryStatus: "error"
              }
            }
          }
        };
      });
    } finally {
      setLocalUploading(false);
    }
  };

  const onUpload = async (file: File) => {
    setError(null);
    const optimisticId = `bank-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    useOnboardingStore.setState((state) => {
      const current = state.byClientId[clientId];
      if (!current) return state;
      const existing = Array.isArray((current as any).bankDetails?.uploads) ? (current as any).bankDetails.uploads : [];
      return {
        ...state,
        byClientId: {
          ...state.byClientId,
          [clientId]: {
            ...current,
            bankDetails: {
              ...current.bankDetails,
              uploads: [...existing, { uploadId: optimisticId, status: "uploading", progress: 0, file: null }],
              extractStatus: "idle",
              highlights: []
            }
          }
        }
      };
    });

    try {
      const form = new FormData();
      form.append("clientId", clientId);
      form.append("kind", "bank");
      // Presign/uploadId are mocked by the server if omitted; to keep this upload fully working,
      // we follow the same presign->upload API calls used elsewhere.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const presign = await api.post<{ uploadId: string; uploadUrl: string }>("/api/uploads/presign", { kind: "bank" });
      form.append("uploadId", presign.data.uploadId);
      form.append("file", file);

      useOnboardingStore.setState((state) => {
        const current = state.byClientId[clientId];
        if (!current) return state;
        const existing = Array.isArray((current as any).bankDetails?.uploads) ? (current as any).bankDetails.uploads : [];
        const nextUploads = existing.map((u: any) =>
          u.uploadId === optimisticId ? { ...u, uploadId: presign.data.uploadId, status: "uploading", progress: 60 } : u
        );
        return {
          ...state,
          byClientId: {
            ...state.byClientId,
            [clientId]: {
              ...current,
              bankDetails: { ...current.bankDetails, uploads: nextUploads }
            }
          }
        };
      });

      const res = await api.post("/api/uploads/upload", form, { headers: { "Content-Type": "multipart/form-data" } });
      useOnboardingStore.setState((state) => {
        const current = state.byClientId[clientId];
        if (!current) return state;
        const existing = Array.isArray((current as any).bankDetails?.uploads) ? (current as any).bankDetails.uploads : [];
        const nextUploads = existing.map((u: any) =>
          u.uploadId === presign.data.uploadId
            ? { ...u, status: "completed", progress: 100, file: res.data.file, derived: res.data.derived }
            : u
        );
        return {
          ...state,
          byClientId: {
            ...state.byClientId,
            [clientId]: {
              ...current,
              bankDetails: {
                ...current.bankDetails,
                uploads: nextUploads
              }
            }
          }
        };
      });
    } catch (e: any) {
      setError(e?.message ?? "Upload failed");
      useOnboardingStore.setState((state) => {
        const current = state.byClientId[clientId];
        if (!current) return state;
        const existing = Array.isArray((current as any).bankDetails?.uploads) ? (current as any).bankDetails.uploads : [];
        const nextUploads = existing.map((u: any) =>
          u.uploadId === optimisticId ? { ...u, status: "error", progress: 0, file: null, errorMessage: String(e?.message ?? "Upload failed") } : u
        );
        return {
          ...state,
          byClientId: {
            ...state.byClientId,
            [clientId]: {
              ...current,
              bankDetails: {
                ...current.bankDetails,
                uploads: nextUploads
              }
            }
          }
        };
      });
    }
  };

  return (
    <div className="flex flex-col gap-6 px-6 py-6">
      <div>
        <h2 className="text-xl font-semibold">Bank Details</h2>
        <div className="mt-1 text-sm text-muted">
          Upload and process bank statements to generate a comprehensive financial summary. This data will be used to reconcile TDS and other financial records.
        </div>
      </div>

      <Card className="border-border bg-background">
        <CardHeader>
          <CardTitle className="text-base">Source Documentation</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="rounded-md border border-border bg-background p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div className="flex-1">
                <FileDropzone
                  accept=".pdf,application/pdf"
                  onFile={onUpload}
                  multiple
                  maxSizeBytes={15 * 1024 * 1024}
                />
              </div>

              <div className="flex flex-col gap-2 md:min-w-[220px]">
                <div className="flex gap-2">
                  {supported.map((s) => (
                    <Badge key={s.label} variant="secondary" className="text-[11px]">
                      {s.label} (Verified)
                    </Badge>
                  ))}
                </div>
                <div className="mt-2">
                  <label htmlFor="step4-fy-input" className="mb-1 block text-xs font-medium text-muted">
                    Financial Year (FY)
                  </label>
                  <input
                    id="step4-fy-input"
                    value={fyInput}
                    onChange={(e) => setFyInput(e.target.value)}
                    placeholder="2024-25"
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-foreground/20"
                  />
                </div>
                <div className="mt-4 flex flex-col gap-2">
                  <Button onClick={onExtract} disabled={!canExtract || localUploading}>
                    Extract
                  </Button>
                  <Button
                    variant="outline"
                    onClick={onGenerateSummary}
                    disabled={localUploading || !hasCompletedUpload || bankDetails?.extractStatus !== "ready"}
                  >
                    Generate Summary
                  </Button>
                </div>

                <div className="mt-2 text-xs text-muted">
                  Extract status: <span className="font-medium">{bankDetails?.extractStatus}</span>
                </div>
                <div className="mt-1 text-xs text-muted">
                  Source:{" "}
                  <span className="font-medium">
                    {bankDetails?.lastExtractSource === "python"
                      ? `Python${bankDetails?.pythonJobId ? ` (job ${bankDetails.pythonJobId})` : ""}`
                      : bankDetails?.lastExtractSource === "mock"
                        ? "Mock (auto-generated)"
                        : "—"}
                  </span>
                </div>
                {bankDetails?.lastExtractSource === "mock" && pythonFallbackReason ? (
                  <div className="mt-2 rounded-md border border-amber-600/30 bg-amber-600/10 p-2 text-xs text-amber-700">
                    Python call failed, so mock values were used:
                    <div className="mt-1 font-mono break-words">{pythonFallbackReason}</div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {error ? <div className="mt-4 rounded-md border border-red-600/30 bg-red-600/10 p-3 text-sm text-red-700">{error}</div> : null}

          <div className="mt-8">
            <div className="mb-4 rounded-md border border-border bg-background p-4">
              <div className="text-sm font-semibold">Source PDF List by Account</div>
              <div className="mt-2 space-y-2">
                {sourceListByAccount.length ? (
                  sourceListByAccount.map((item) => (
                    <div key={item.key} className="rounded-md border border-border px-3 py-2">
                      <div className="text-xs text-muted">{item.bank}</div>
                      <div className="font-mono text-xs">{item.account}</div>
                      <div className="mt-1 text-xs">
                        {item.sources.length ? item.sources.join(", ") : "No source file metadata"}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-sm text-muted">No extracted account rows yet.</div>
                )}
              </div>
            </div>

            <div className="mb-4 rounded-md border border-border bg-background p-4">
              <div className="text-sm font-semibold">Uploaded PDFs</div>
              <div className="mt-2 space-y-2">
                {uploads.length ? (
                  uploads.map((u) => (
                    <div key={u.uploadId} className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{u.file?.name ?? "Uploading..."}</div>
                        <div className="text-xs text-muted">
                          {u.status} • {Math.round(u.progress)}%
                        </div>
                      </div>
                      <Badge
                        variant={
                          u.status === "completed"
                            ? "success"
                            : u.status === "error"
                              ? "danger"
                              : u.status === "uploading"
                                ? "warning"
                                : "secondary"
                        }
                      >
                        {u.status}
                      </Badge>
                    </div>
                  ))
                ) : (
                  <div className="text-sm text-muted">No PDFs uploaded yet.</div>
                )}
              </div>
            </div>

            <div className="mb-2 text-sm font-semibold">Financial Highlights</div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bank Name</TableHead>
                  <TableHead>ACC NO</TableHead>
                  <TableHead>Source PDF(s)</TableHead>
                  <TableHead>Total Credits</TableHead>
                  <TableHead>Total Debits</TableHead>
                  <TableHead>Final Balance</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {highlights.length ? (
                  highlights.map((h) => (
                    <TableRow key={h.rowId}>
                      <TableCell>{h.bankName}</TableCell>
                      <TableCell className="font-mono text-xs">{h.accNo}</TableCell>
                      <TableCell className="text-xs text-muted">
                        {h.sourceFiles?.length
                          ? h.sourceFiles.join(", ")
                          : h.sourceFile
                            ? h.sourceFile
                            : "—"}
                      </TableCell>
                      <TableCell>{h.totalCredits === null ? "Unknown" : h.totalCredits.toLocaleString("en-IN")}</TableCell>
                      <TableCell>{h.totalDebits === null ? "Unknown" : h.totalDebits.toLocaleString("en-IN")}</TableCell>
                      <TableCell>{h.closingBalance === null ? "Unknown" : h.closingBalance.toLocaleString("en-IN")}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            h.status.toLowerCase().includes("encrypt")
                              ? "danger"
                              : h.status.toLowerCase().includes("not valid")
                                ? "warning"
                                : "success"
                          }
                        >
                          {h.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-muted">
                      Upload a bank statement and click <span className="font-semibold">Extract</span> to populate highlights.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <StepFooter onBack={() => setStep(clientId, 3)} onSave={() => setStep(clientId, 4)} canSave={true} onNext={() => setStep(clientId, 5)} canNext={canNext} />
    </div>
  );
}

