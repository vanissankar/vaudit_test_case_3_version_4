"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { api } from "@/lib/axios";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const schema = z.object({
  declarationAccepted: z.boolean().refine((v) => v === true, { message: "You must accept the declaration." })
});

type FormValues = z.infer<typeof schema>;

function CheckIcon({ checked }: { checked: boolean }) {
  if (!checked) {
    return (
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-border text-muted">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M20 6 9 17l-5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  return (
    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600/15 text-emerald-700 border border-emerald-600/20">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M20 6 9 17l-5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export default function Step8SubmitForm({ clientId }: { clientId: string }) {
  const setStep = useOnboardingStore((s) => s.setStep);
  const state = useOnboardingStore((s) => s.byClientId[clientId]);

  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: { declarationAccepted: state?.submission.declarationAccepted ?? false }
  });

  const { watch, setValue, handleSubmit, formState } = form;
  const checked = watch("declarationAccepted");

  const completion = useMemo(() => {
    const clientDetails = state?.clientDetails;
    const uploads = state?.uploads;
    const bank = state?.bankDetails;
    const businessExpenses = state?.businessExpenses.items ?? [];
    const loanDetails = state?.loanDetails;
    const amort = state?.amortisation;

    const panOk = Boolean(clientDetails?.panNumber && clientDetails.panNumber.length >= 10);
    const dobOk = Boolean(clientDetails?.dateOfBirth);
    const clientOk = panOk && dobOk && Boolean(clientDetails?.assessmentYear);

    const formUploadsOk = uploads?.form26as.status === "completed" && uploads?.tis.status === "completed";
    const tdsOk = (state?.tdsReconciliation.rows?.length ?? 0) > 0;
    const bankOk = bank?.extractStatus === "ready" && (bank?.highlights?.length ?? 0) > 0;
    const expensesOk = businessExpenses.length > 0 && businessExpenses.every((e) => typeof e.amount === "number" && Number.isFinite(e.amount) && (e.amount as number) >= 0);
    const loansOk = loanDetails?.hasLoans === "no" || (loanDetails?.loans?.length ?? 0) > 0;
    const amortOk = loanDetails?.hasLoans === "no" || (amort?.rows?.length ?? 0) > 0;

    return {
      clientOk,
      formUploadsOk,
      tdsOk,
      bankOk,
      expensesOk,
      loansOk,
      amortOk,
      finalReviewOk: Boolean(state?.submission.declarationAccepted)
    };
  }, [state]);

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const payload = {
        clientDetails: state?.clientDetails,
        uploads: state?.uploads,
        tdsReconciliation: state?.tdsReconciliation,
        bankDetails: state?.bankDetails,
        businessExpenses: state?.businessExpenses,
        loanDetails: state?.loanDetails,
        amortisation: state?.amortisation,
        submission: state?.submission
      };
      const res = await api.post("/api/onboarding/submit", { clientId, payload });
      if (!res.data.ok) {
        setError(res.data.message ?? "Submission failed");
        setSubmitting(false);
        return;
      }
      setSuccessMsg("Submitted successfully. Your onboarding workflow is now locked.");
      useOnboardingStore.setState((s) => {
        const current = s.byClientId[clientId];
        if (!current) return s;
        return {
          ...s,
          byClientId: {
            ...s.byClientId,
            [clientId]: {
              ...current,
              submission: { ...current.submission, declarationAccepted: true, submittedAt: res.data.submittedAt }
            }
          }
        };
      });
      setSubmitting(false);
    } catch (e: any) {
      setError(e?.message ?? "Submission failed");
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 px-6 py-6">
      <div>
        <h2 className="text-xl font-semibold">Final Submission</h2>
        <div className="mt-1 text-sm text-muted">Section 8</div>
      </div>

      <Card className="border-border bg-background">
        <CardHeader>
          <CardTitle className="text-base">Checklist</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid gap-3 md:grid-cols-2">
            {[
              { key: "client", label: "Client Details", ok: completion.clientOk },
              { key: "uploads", label: "Form Uploads", ok: completion.formUploadsOk },
              { key: "tds", label: "TDS Summary", ok: completion.tdsOk },
              { key: "bank", label: "Bank Details", ok: completion.bankOk },
              { key: "expenses", label: "Business Expenses", ok: completion.expensesOk },
              { key: "loans", label: "Loan Details", ok: completion.loansOk },
              { key: "amort", label: "Loan Summary", ok: completion.amortOk },
              { key: "final", label: "Final Review", ok: completion.finalReviewOk }
            ].map((item) => (
              <div key={item.key} className="flex items-center gap-3 rounded-md border border-border bg-background px-3 py-2">
                <CheckIcon checked={item.ok} />
                <div className="text-sm font-medium">{item.label}</div>
                {item.ok ? <Badge variant="success">Done</Badge> : <Badge variant="secondary">Pending</Badge>}
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-col gap-3 rounded-md border border-border bg-background p-4">
            <div className="flex items-start gap-3">
              <Checkbox
                checked={checked}
                onChange={(e) => {
                  const v = e.target.checked;
                  setValue("declarationAccepted", v, { shouldValidate: true, shouldDirty: true });
                  useOnboardingStore.setState((s) => {
                    const current = s.byClientId[clientId];
                    if (!current) return s;
                    return {
                      ...s,
                      byClientId: {
                        ...s.byClientId,
                        [clientId]: {
                          ...current,
                          submission: { ...current.submission, declarationAccepted: v }
                        }
                      }
                    };
                  });
                }}
              />
              <div className="text-sm">
                <div className="font-medium">Declaration</div>
                <div className="mt-1 text-xs text-muted">
                  I confirm that the information provided is accurate and complete to the best of my knowledge.
                </div>
              </div>
            </div>

            {formState.errors.declarationAccepted ? (
              <div className="text-xs text-red-700">{formState.errors.declarationAccepted.message}</div>
            ) : null}

            {error ? <div className="rounded-md border border-red-600/30 bg-red-600/10 p-3 text-sm text-red-700">{error}</div> : null}
            {successMsg ? <div className="rounded-md border border-emerald-600/30 bg-emerald-600/10 p-3 text-sm text-emerald-700">{successMsg}</div> : null}

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setStep(clientId, 7)} disabled={submitting}>
                &lt; Back
              </Button>
              <Button
                onClick={handleSubmit(submit)}
                disabled={!checked || submitting}
              >
                {submitting ? "Submitting..." : "Submit"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

