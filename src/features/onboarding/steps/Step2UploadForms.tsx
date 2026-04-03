"use client";

import { useMemo } from "react";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { StepFooter } from "@/features/onboarding/components/StepFooter";
import { DocumentUploadBox } from "@/features/onboarding/components/DocumentUploadBox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function Step2UploadForms({ clientId }: { clientId: string }) {
  const setStep = useOnboardingStore((s) => s.setStep);
  const form26as = useOnboardingStore((s) => s.byClientId[clientId]?.uploads.form26as);
  const tis = useOnboardingStore((s) => s.byClientId[clientId]?.uploads.tis);
  const tdsReconciliation = useOnboardingStore((s) => s.byClientId[clientId]?.tdsReconciliation);

  const canNext = (form26as?.status ?? "pending") === "completed";

  const chartData = useMemo(() => {
    const rows = tdsReconciliation.rows ?? [];
    if (!rows.length) {
      return [
        { quarter: "Q1", diff: 0 },
        { quarter: "Q2", diff: 0 },
        { quarter: "Q3", diff: 0 },
        { quarter: "Q4", diff: 0 }
      ];
    }
    return rows.map((r) => ({ quarter: r.quarter, diff: r.difference }));
  }, [tdsReconciliation.rows]);

  return (
    <div className="flex flex-col gap-6 px-6 py-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Upload Documents</h2>
          <div className="mt-1 text-sm text-muted">Section 2</div>
        </div>
        <div className="rounded-md border border-border bg-background px-3 py-2 text-xs text-muted">
          Upload forms and track extraction status.
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <DocumentUploadBox
          clientId={clientId}
          kind="form26as"
          title="Form 26AS"
          description="Annual Tax Statement showing tax credits, TDS, and TCS details."
          supportedAccept="application/pdf,.pdf"
          uploadKindForApi="form26as"
        />

        <div className="flex flex-col gap-4">
          <Card className="border-border bg-background">
            <CardHeader>
              <CardTitle className="text-base">TDS Summary</CardTitle>
              <div className="mt-1 text-xs text-muted">Visualization updates after uploads.</div>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="flex items-center justify-between gap-3 pb-2">
                <div className="text-sm font-medium">Net Variance</div>
                <div>
                  <Badge variant={tdsReconciliation.requiresAudit ? "warning" : "success"}>
                    {tdsReconciliation.netVariance === 0 ? "Matched" : "Review required"}
                  </Badge>
                </div>
              </div>

              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 12, right: 12, left: 0, bottom: 12 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="quarter" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="diff" fill="#111827" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <DocumentUploadBox
            clientId={clientId}
            kind="tis"
            title="Form TIS"
            description="Taxpayer Information Summary containing categorized financial activities."
            supportedAccept="application/pdf,.pdf"
            uploadKindForApi="tis"
          />
        </div>
      </div>

      <StepFooter
        onBack={() => setStep(clientId, 1)}
        onSave={() => setStep(clientId, 2)}
        canSave={true}
        onNext={() => setStep(clientId, 3)}
        canNext={canNext}
      />
    </div>
  );
}

