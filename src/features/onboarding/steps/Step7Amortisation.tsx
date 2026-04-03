"use client";

import { useEffect, useMemo } from "react";
import { useOnboardingStore, type LoanDetailsItem, type AmortisationRow } from "@/store/useOnboardingStore";
import { StepFooter } from "@/features/onboarding/components/StepFooter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function ymToDate(ym: string) {
  const [y, m] = ym.split("-").map((x) => Number(x));
  return new Date(y, (m ?? 1) - 1, 1);
}

function dateToYm(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function computeLoanSchedule(loan: LoanDetailsItem): AmortisationRow[] {
  const start = ymToDate(loan.startMonth);
  const tenure = Number(loan.loanTenureMonths || 0);
  const emi = Number(loan.emiAmount || 0);
  const monthlyRate = (Number(loan.interestRate || 0) / 100) / 12;
  let balance = Number(loan.outstandingBalance || 0);

  const rows: AmortisationRow[] = [];
  for (let i = 0; i < tenure; i++) {
    const month = new Date(start.getFullYear(), start.getMonth() + i, 1);
    const interestDue = balance * monthlyRate;
    const interestPaid = Math.min(interestDue, emi);
    let principalPaid = Math.max(0, emi - interestPaid);
    if (principalPaid > balance) principalPaid = balance;
    balance = Math.max(0, balance - principalPaid);
    rows.push({
      month: dateToYm(month),
      emi,
      principalPaid,
      interestPaid,
      closingBalance: balance
    });
    if (balance <= 0) break;
  }
  return rows;
}

export default function Step7Amortisation({ clientId }: { clientId: string }) {
  const setStep = useOnboardingStore((s) => s.setStep);
  const loanDetails = useOnboardingStore((s) => s.byClientId[clientId]?.loanDetails);

  const loans = loanDetails?.loans ?? [];

  const amortisationComputed = useMemo(() => {
    const scheduleByMonth = new Map<string, { emi: number; principal: number; interest: number; closing: number }>();
    const homeLoans = loans.filter((l) => l.typeOfLoan === "Home Loan");
    const businessLoans = loans.filter((l) => l.typeOfLoan === "Business Loan");

    function accumulate(categoryLoans: LoanDetailsItem[]) {
      let totalOutstanding = 0;
      let totalInterest = 0;
      let totalPrincipal = 0;
      for (const loan of categoryLoans) {
        totalOutstanding += Number(loan.outstandingBalance || 0);
        const rows = computeLoanSchedule(loan);
        for (const r of rows) {
          totalInterest += Number(r.interestPaid || 0);
          totalPrincipal += Number(r.principalPaid || 0);
        }
      }
      return { totalOutstanding, interest: totalInterest, principal: totalPrincipal };
    }

    for (const loan of loans) {
      const rows = computeLoanSchedule(loan);
      for (const r of rows) {
        const key = r.month;
        const prev = scheduleByMonth.get(key) ?? { emi: 0, principal: 0, interest: 0, closing: 0 };
        scheduleByMonth.set(key, {
          emi: prev.emi + (r.emi || 0),
          principal: prev.principal + (r.principalPaid || 0),
          interest: prev.interest + (r.interestPaid || 0),
          closing: prev.closing + (r.closingBalance || 0)
        });
      }
    }

    const monthKeys = Array.from(scheduleByMonth.keys()).sort();
    const rows: AmortisationRow[] = monthKeys.map((m) => {
      const v = scheduleByMonth.get(m)!;
      return {
        month: m,
        emi: Number(v.emi.toFixed(2)),
        principalPaid: Number(v.principal.toFixed(2)),
        interestPaid: Number(v.interest.toFixed(2)),
        closingBalance: Number(v.closing.toFixed(2))
      };
    });

    return {
      homeLoan: accumulate(homeLoans),
      businessLoan: accumulate(businessLoans),
      rows
    };
  }, [loans]);

  const persist = (computed: typeof amortisationComputed) => {
    useOnboardingStore.setState((state) => {
      const current = state.byClientId[clientId];
      if (!current) return state;
      return {
        ...state,
        byClientId: {
          ...state.byClientId,
          [clientId]: {
            ...current,
            amortisation: computed
          }
        }
      };
    });
  };

  useEffect(() => {
    persist(amortisationComputed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amortisationComputed]);

  const canNext = amortisationComputed.rows.length > 0 || loanDetails?.hasLoans === "no";

  return (
    <div className="flex flex-col gap-6 px-6 py-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Amortisation (Loan Summary)</h2>
          <div className="mt-1 text-sm text-muted">Section 7</div>
        </div>
        {loanDetails?.hasLoans === "no" ? <Badge variant="secondary">No loans selected</Badge> : null}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-border bg-background">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Home Loan Summary</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-xs text-muted">Total Outstanding</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">{amortisationComputed.homeLoan.totalOutstanding.toLocaleString("en-IN")}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Interest</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">{amortisationComputed.homeLoan.interest.toLocaleString("en-IN")}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Principal</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">{amortisationComputed.homeLoan.principal.toLocaleString("en-IN")}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-background">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Business Loan Summary</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-xs text-muted">Total Outstanding</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">{amortisationComputed.businessLoan.totalOutstanding.toLocaleString("en-IN")}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Interest</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">{amortisationComputed.businessLoan.interest.toLocaleString("en-IN")}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Principal</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">{amortisationComputed.businessLoan.principal.toLocaleString("en-IN")}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border bg-background">
        <CardHeader>
          <CardTitle className="text-base">Month-wise breakdown</CardTitle>
          <div className="mt-1 text-xs text-muted">EMI, principal & interest allocations</div>
        </CardHeader>
        <CardContent className="pt-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead>EMI</TableHead>
                <TableHead>Principal Paid</TableHead>
                <TableHead>Interest Paid</TableHead>
                <TableHead>Closing Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {amortisationComputed.rows.length ? (
                amortisationComputed.rows.map((r) => (
                  <TableRow key={r.month}>
                    <TableCell className="font-medium">{r.month}</TableCell>
                    <TableCell>{r.emi.toLocaleString("en-IN")}</TableCell>
                    <TableCell>{r.principalPaid.toLocaleString("en-IN")}</TableCell>
                    <TableCell>{r.interestPaid.toLocaleString("en-IN")}</TableCell>
                    <TableCell>{r.closingBalance.toLocaleString("en-IN")}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-muted">
                    No amortisation schedule available.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <StepFooter
        onBack={() => setStep(clientId, 6)}
        onSave={() => setStep(clientId, 7)}
        canSave={true}
        onNext={() => setStep(clientId, 8)}
        canNext={canNext}
      />
    </div>
  );
}

