"use client";

import { useMemo } from "react";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { StepFooter } from "@/features/onboarding/components/StepFooter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LineChart, Line } from "recharts";

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows
    .map((r) =>
      r
        .map((c) => `"${String(c).replaceAll('"', '""')}"`)
        .join(",")
    )
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function Step3TdsSummary({ clientId }: { clientId: string }) {
  const setStep = useOnboardingStore((s) => s.setStep);
  const form26as = useOnboardingStore((s) => s.byClientId[clientId]?.uploads.form26as);
  const tis = useOnboardingStore((s) => s.byClientId[clientId]?.uploads.tis);
  const reconciliation = useOnboardingStore((s) => s.byClientId[clientId]?.tdsReconciliation);

  const canNext = (form26as?.status ?? "pending") === "completed" && (tis?.status ?? "pending") === "completed";

  const chartData = useMemo(() => {
    const rows = reconciliation?.rows ?? [];
    if (!rows.length) {
      return [{ quarter: "Q1", books: 0, ais: 0 }, { quarter: "Q2", books: 0, ais: 0 }, { quarter: "Q3", books: 0, ais: 0 }, { quarter: "Q4", books: 0, ais: 0 }];
    }
    return rows.map((r) => ({ quarter: r.quarter, books: r.tdsBooks, ais: r.aisRecord }));
  }, [reconciliation?.rows]);

  const exportTable = () => {
    const rows = reconciliation?.rows ?? [];
    const header = ["Quarter", "Form 26Q", "TDS Books", "AIS Record", "Difference", "Status"];
    const dataRows = rows.map((r) => [r.quarter, r.form26Q, r.tdsBooks, r.aisRecord, r.difference, r.status]);
    downloadCsv(`tds-reconciliation-${clientId}.csv`, [header, ...dataRows]);
  };

  const netBadgeVariant = reconciliation?.requiresAudit ? "warning" : "success";
  const netVariance = reconciliation?.netVariance ?? 0;

  return (
    <div className="flex flex-col gap-6 px-6 py-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">TDS Reconciliation Summary</h2>
          <div className="mt-1 text-sm text-muted">Section 3</div>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={exportTable}>
            Export Reconciliation Report (mock)
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="border-border bg-background">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted">TOTAL TDS (26AS)</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-2xl font-semibold tabular-nums">₹{(reconciliation?.totalTds26as ?? 0).toLocaleString("en-IN")}</div>
          </CardContent>
        </Card>

        <Card className="border-border bg-background">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted">TOTAL TDS (AIS)</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-2xl font-semibold tabular-nums">₹{(reconciliation?.totalTdsAis ?? 0).toLocaleString("en-IN")}</div>
          </CardContent>
        </Card>

        <Card className="border-border bg-background">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted">NET VARIANCE</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex items-center gap-3">
              <div className="text-2xl font-semibold tabular-nums">
                {netVariance < 0 ? "-₹" : "₹"}
                {Math.abs(netVariance).toLocaleString("en-IN")}
              </div>
              <Badge variant={netBadgeVariant}>
                {reconciliation?.requiresAudit ? "Requires Audit" : "Summary Complete"}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border bg-background">
          <CardHeader>
            <CardTitle className="text-base">Detailed Quarterly Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Financial Quarter</TableHead>
                  <TableHead>Form 26Q</TableHead>
                  <TableHead>TDS Books</TableHead>
                  <TableHead>AIS Record</TableHead>
                  <TableHead>Difference</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(reconciliation?.rows?.length ? reconciliation.rows : chartData.map((d) => ({ quarter: d.quarter, tdsBooks: d.books, aisRecord: d.ais, form26Q: d.books, difference: d.books - d.ais, status: "Pending" as const })) as any[]).map((r: any) => {
                  const variant = r.status === "Matched" ? "success" : r.status === "Mismatch" ? "danger" : "secondary";
                  return (
                    <TableRow key={r.quarter} className={r.status === "Mismatch" ? "bg-red-600/5" : ""}>
                      <TableCell className="font-medium">{r.quarter}</TableCell>
                      <TableCell>{r.form26Q}</TableCell>
                      <TableCell>{r.tdsBooks}</TableCell>
                      <TableCell>{r.aisRecord}</TableCell>
                      <TableCell>{r.difference}</TableCell>
                      <TableCell>
                        <Badge variant={variant}>{r.status}</Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="border-border bg-background">
          <CardHeader>
            <CardTitle className="text-base">26AS vs AIS Trend</CardTitle>
            <div className="mt-1 text-xs text-muted">Quarter-wise totals</div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="quarter" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="books" name="TDS Books" stroke="#111827" strokeWidth={2} />
                  <Line type="monotone" dataKey="ais" name="AIS Record" stroke="#6b7280" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <StepFooter
        onBack={() => setStep(clientId, 2)}
        onSave={() => setStep(clientId, 3)}
        canSave={true}
        onNext={() => setStep(clientId, 4)}
        canNext={canNext}
      />
    </div>
  );
}

