"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/axios";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type RecentActivityResponse = {
  rows: Array<{
    id: string;
    clientName: string;
    panNumber: string;
    dob: string;
    ay: string;
    statusLabel: string;
    statusVariant: "success" | "warning" | "danger" | "secondary";
    remarks: string;
    onboardDate: string;
    updatedDate: string;
  }>;
};

function StatusKpiCard({ label, count }: { label: string; count: number }) {
  return (
    <Card className="p-4">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{count.toString().padStart(5, "0")}</div>
    </Card>
  );
}

function statusBucket(activityStatusLabel: string) {
  const s = activityStatusLabel.toLowerCase();
  if (s.includes("completed") && !s.includes("filing completed")) return "Onboarding Completed";
  if (s.includes("in progress") && !s.includes("filing")) return "Onboarding In Progress";
  if (s.includes("pending with client")) return "Data Pending with Client";
  if (s.includes("draft preparation")) return "Draft Preparation (WIP)";
  if (s.includes("draft submitted")) return "Draft Submitted";
  if (s.includes("proceed to file")) return "Proceed to File";
  if (s.includes("filing in progress")) return "Filing in Progress";
  if (s.includes("filing completed")) return "Filing Completed";
  if (s.includes("soft copy sent")) return "Soft Copy Sent";
  if (s.includes("signed copy sent")) return "Signed Copy Sent";
  if (s.includes("physical copy sent")) return "Physical Copy Sent";
  return null;
}

export default function DashboardOverview() {
  const router = useRouter();
  const rowsInStore = useOnboardingStore((s) => s.dashboardActivity);
  const setActiveClientId = useOnboardingStore((s) => s.setActiveClientId);

  const [search, setSearch] = useState("");

  const recentActivityQuery = useQuery({
    queryKey: ["recentActivity"],
    queryFn: async () => {
      const res = await api.get<RecentActivityResponse>("/api/dashboard/recent-activity");
      return res.data;
    }
  });

  const rows = recentActivityQuery.data?.rows ?? rowsInStore ?? [];

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      return r.clientName.toLowerCase().includes(q) || r.panNumber.toLowerCase().includes(q);
    });
  }, [rows, search]);

  const kpis = useMemo(() => {
    const buckets = [
      "Onboarding Completed",
      "Onboarding In Progress",
      "Data Pending with Client",
      "Draft Preparation (WIP)",
      "Draft Submitted",
      "Proceed to File",
      "Filing in Progress",
      "Filing Completed",
      "Soft Copy Sent",
      "Signed Copy Sent",
      "Physical Copy Sent"
    ];
    const map = Object.fromEntries(buckets.map((b) => [b, 0])) as Record<string, number>;
    for (const r of rows) {
      const bucket = statusBucket(r.statusLabel);
      if (bucket && map[bucket] !== undefined) map[bucket] += 1;
    }
    return buckets.map((label) => ({ label, count: map[label] ?? 0 }));
  }, [rows]);

  return (
    <div className="flex flex-col gap-6 py-6">
      <section>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {kpis.map((k) => (
            <StatusKpiCard key={k.label} label={k.label} count={k.count} />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Button
          variant="secondary"
          className="w-full sm:w-auto"
          onClick={async () => {
            const res = await api.post<{ clientId: string }>("/api/onboarding/create", {});
            const clientId = res.data.clientId;
            setActiveClientId(clientId);
            router.push(`/dashboard/onboarding/${encodeURIComponent(clientId)}`);
          }}
        >
          + Start client onboarding
        </Button>

        <div className="w-full sm:w-96">
          <Label htmlFor="search">Search client by Name or PAN</Label>
          <Input
            id="search"
            placeholder="Search client by Name or PAN"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </section>

      <section>
        <div className="mb-2 text-sm font-semibold">Recent Activity</div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Client Name</TableHead>
              <TableHead>PAN Number</TableHead>
              <TableHead>DOB</TableHead>
              <TableHead>AY</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Remarks</TableHead>
              <TableHead>Onboard Date</TableHead>
              <TableHead>Updated Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-muted">
                  No matching clients.
                </TableCell>
              </TableRow>
            ) : (
              filteredRows.map((r) => (
                <TableRow
                  key={r.id}
                  className="cursor-pointer"
                  onClick={() => router.push(`/dashboard/onboarding/${encodeURIComponent(r.id)}`)}
                >
                  <TableCell>{r.clientName}</TableCell>
                  <TableCell className="font-mono text-xs">{r.panNumber}</TableCell>
                  <TableCell>{r.dob}</TableCell>
                  <TableCell>{r.ay}</TableCell>
                  <TableCell>
                    <Badge variant={r.statusVariant}>{r.statusLabel}</Badge>
                  </TableCell>
                  <TableCell className="text-muted">{r.remarks}</TableCell>
                  <TableCell>{r.onboardDate}</TableCell>
                  <TableCell>{r.updatedDate}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </section>
    </div>
  );
}

