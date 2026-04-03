"use client";

import { useEffect, useMemo } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { StepFooter } from "@/features/onboarding/components/StepFooter";
import { useOnboardingStore, type LoanDetailsItem, type LoanType, type LoanCategory } from "@/store/useOnboardingStore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileDropzone } from "@/features/onboarding/components/FileDropzone";
import { api } from "@/lib/axios";

const loanTypes: LoanType[] = ["Home Loan", "Business Loan", "Other"];
const categories: LoanCategory[] = ["Housing", "Enterprise", "Working Capital", "Other"];

const uploadFileSchema = z
  .object({
    name: z.string(),
    size: z.number(),
    type: z.string(),
    lastModified: z.number(),
    uploadedAt: z.string()
  })
  .partial();

const schema = z
  .object({
    hasLoans: z.enum(["yes", "no"]),
    loans: z.array(
      z.object({
        id: z.string(),
        typeOfLoan: z.enum(loanTypes as [string, ...string[]]),
        category: z.enum(categories as [string, ...string[]]),
        providerName: z.string().trim().min(1, "Provider name is required"),
        loanAmount: z
          .union([z.number().positive(), z.string().min(1)])
          .transform((v) => (typeof v === "number" ? v : Number(v)))
          .refine((n) => Number.isFinite(n) && n > 0, "Loan amount must be > 0"),
        startMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Start month must be YYYY-MM"),
        emiAmount: z
          .union([z.number().nonnegative(), z.string().min(1)])
          .transform((v) => (typeof v === "number" ? v : Number(v)))
          .refine((n) => Number.isFinite(n) && n >= 0, "EMI must be >= 0"),
        interestRate: z
          .union([z.number().nonnegative(), z.string().min(1)])
          .transform((v) => (typeof v === "number" ? v : Number(v)))
          .refine((n) => Number.isFinite(n) && n >= 0, "Interest rate must be >= 0"),
        outstandingBalance: z
          .union([z.number().nonnegative(), z.string().min(1)])
          .transform((v) => (typeof v === "number" ? v : Number(v)))
          .refine((n) => Number.isFinite(n) && n >= 0, "Outstanding balance must be >= 0"),
        loanTenureMonths: z
          .union([z.number().positive(), z.string().min(1)])
          .transform((v) => (typeof v === "number" ? v : Number(v)))
          .refine((n) => Number.isFinite(n) && n > 0, "Loan tenure must be > 0"),
        file: uploadFileSchema.optional().nullable()
      })
    )
  })
  .refine(
    (v) => (v.hasLoans === "no" ? v.loans.length === 0 : v.loans.length > 0),
    { message: "Add at least one loan when 'Yes' is selected", path: ["loans"] }
  );

type FormValues = z.infer<typeof schema>;

export default function Step6LoanDetails({ clientId }: { clientId: string }) {
  const setStep = useOnboardingStore((s) => s.setStep);
  const loanDetails = useOnboardingStore((s) => s.byClientId[clientId]?.loanDetails);
  const existingLoans = loanDetails?.loans ?? [];
  const fileById = useMemo(() => {
    return new Map(existingLoans.map((l) => [l.id, l.file]));
  }, [existingLoans]);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: {
      hasLoans: loanDetails?.hasLoans ?? "no",
      loans:
        (loanDetails?.loans ?? []).map((l) => ({
          id: l.id,
          typeOfLoan: l.typeOfLoan,
          category: l.category,
          providerName: l.providerName,
          loanAmount: l.loanAmount as any,
          startMonth: l.startMonth,
          emiAmount: l.emiAmount as any,
          interestRate: l.interestRate as any,
          outstandingBalance: l.outstandingBalance as any,
          loanTenureMonths: l.loanTenureMonths as any,
          file: l.file as any
        })) as any
    }
  });

  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { isValid },
    reset,
    setValue
  } = form;

  const { fields, append } = useFieldArray({
    control,
    name: "loans"
  });

  useEffect(() => {
    reset({
      hasLoans: loanDetails?.hasLoans ?? "no",
      loans:
        (loanDetails?.loans ?? []).map((l) => ({
          id: l.id,
          typeOfLoan: l.typeOfLoan,
          category: l.category,
          providerName: l.providerName,
          loanAmount: l.loanAmount as any,
          startMonth: l.startMonth,
          emiAmount: l.emiAmount as any,
          interestRate: l.interestRate as any,
          outstandingBalance: l.outstandingBalance as any,
          loanTenureMonths: l.loanTenureMonths as any,
          file: l.file as any
        })) as any
    });
  }, [clientId, loanDetails, reset]);

  const hasLoans = watch("hasLoans");

  useEffect(() => {
    if (hasLoans === "no" && fields.length) {
      // Clear loans in the form when user toggles to "No".
      setValue("loans", []);
    }
  }, [fields.length, hasLoans, setValue]);

  const persist = (values: FormValues) => {
    const currentFileByLoanId = new Map((existingLoans ?? []).map((l) => [l.id, l.file]));

    useOnboardingStore.setState((state) => {
      const current = state.byClientId[clientId];
      if (!current) return state;
      const loansToSave: LoanDetailsItem[] =
        values.hasLoans === "no"
          ? []
          : values.loans.map((l) => ({
              id: l.id,
              typeOfLoan: l.typeOfLoan,
              category: l.category,
              providerName: l.providerName,
              loanAmount: l.loanAmount as any,
              startMonth: l.startMonth,
              emiAmount: l.emiAmount as any,
              interestRate: l.interestRate as any,
              outstandingBalance: l.outstandingBalance as any,
              loanTenureMonths: l.loanTenureMonths as any,
              file: (currentFileByLoanId.get(l.id) ?? l.file) as any
            }));

      return {
        ...state,
        byClientId: {
          ...state.byClientId,
          [clientId]: {
            ...current,
            loanDetails: {
              hasLoans: values.hasLoans,
              loans: loansToSave
            }
          }
        }
      };
    });
  };

  const canNext = isValid && (watch("hasLoans") === "no" || fields.length > 0);

  const addLoan = () => {
    append({
      id: `loan-${Date.now()}`,
      typeOfLoan: "Home Loan",
      category: "Housing",
      providerName: "",
      loanAmount: "" as any,
      startMonth: "2025-04",
      emiAmount: "" as any,
      interestRate: "" as any,
      outstandingBalance: "" as any,
      loanTenureMonths: "" as any,
      file: null
    } as any);
  };

  const uploadLoanFile = async (loanId: string, file: File) => {
    // Fully functional mock upload: request upload URL -> upload file -> store metadata.
    const presign = await api.post<{ uploadId: string }>(
      "/api/uploads/presign",
      { kind: "loan" }
    );
    const form = new FormData();
    form.append("clientId", clientId);
    form.append("kind", "loan");
    form.append("uploadId", presign.data.uploadId);
    form.append("file", file);
    const res = await api.post("/api/uploads/upload", form, { headers: { "Content-Type": "multipart/form-data" } });
    const uploaded = res.data.file;

    useOnboardingStore.setState((state) => {
      const current = state.byClientId[clientId];
      if (!current) return state;
      const nextLoans = current.loanDetails.loans.map((l) => (l.id === loanId ? { ...l, file: uploaded } : l));
      return {
        ...state,
        byClientId: {
          ...state.byClientId,
          [clientId]: {
            ...current,
            loanDetails: { ...current.loanDetails, loans: nextLoans }
          }
        }
      };
    });
  };

  return (
    <div className="flex flex-col gap-6 px-6 py-6">
      <div>
        <h2 className="text-xl font-semibold">Loan Details</h2>
        <div className="mt-1 text-sm text-muted">Section 6</div>
      </div>

      <Card className="border-border bg-background">
        <CardHeader>
          <CardTitle className="text-base">Does client have loans?</CardTitle>
          <div className="mt-1 text-sm text-muted">Select Yes/No to manage loan entries.</div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="radio"
                value="yes"
                checked={hasLoans === "yes"}
                {...register("hasLoans")}
              />
              Yes
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="radio"
                value="no"
                checked={hasLoans === "no"}
                {...register("hasLoans")}
              />
              No
            </label>
          </div>
          {schema && !isValid ? <div className="mt-2 text-xs text-muted">Please fill all required fields.</div> : null}
        </CardContent>
      </Card>

      {hasLoans === "yes" ? (
        <div className="flex flex-col gap-6">
          {fields.map((f, idx) => (
            <Card key={f.id} className="border-border bg-background">
              <CardHeader>
                <CardTitle className="text-base">Loan {idx + 1}</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="grid gap-2">
                    <Label>Type of Loan</Label>
                    <select className="flex h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-foreground/20" {...register(`loans.${idx}.typeOfLoan` as const)}>
                      {loanTypes.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-2">
                    <Label>Category</Label>
                    <select className="flex h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-foreground/20" {...register(`loans.${idx}.category` as const)}>
                      {categories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-2">
                    <Label>Provider Name</Label>
                    <Input placeholder="e.g., HDFC Bank" {...register(`loans.${idx}.providerName` as const)} />
                  </div>

                  <div className="grid gap-2">
                    <Label>Loan Amount</Label>
                    <Input type="number" step="0.01" {...register(`loans.${idx}.loanAmount` as const, { valueAsNumber: true })} />
                  </div>

                  <div className="grid gap-2">
                    <Label>Start Month</Label>
                    <Input type="month" {...register(`loans.${idx}.startMonth` as const)} />
                  </div>

                  <div className="grid gap-2">
                    <Label>EMI Amount</Label>
                    <Input type="number" step="0.01" {...register(`loans.${idx}.emiAmount` as const, { valueAsNumber: true })} />
                  </div>

                  <div className="grid gap-2">
                    <Label>Interest Rate (% per year)</Label>
                    <Input type="number" step="0.01" {...register(`loans.${idx}.interestRate` as const, { valueAsNumber: true })} />
                  </div>

                  <div className="grid gap-2">
                    <Label>Outstanding Balance</Label>
                    <Input type="number" step="0.01" {...register(`loans.${idx}.outstandingBalance` as const, { valueAsNumber: true })} />
                  </div>

                  <div className="grid gap-2">
                    <Label>Loan Tenure (Months)</Label>
                    <Input type="number" step="1" {...register(`loans.${idx}.loanTenureMonths` as const, { valueAsNumber: true })} />
                  </div>

                  <div className="grid gap-2">
                    <Label>Loan File (Optional)</Label>
                    <div className="rounded-md border border-border bg-background p-3">
                      <FileDropzone
                        accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                        maxSizeBytes={10 * 1024 * 1024}
                        onFile={(file) => uploadLoanFile(f.id, file)}
                      />
                      <div className="mt-2 text-xs text-muted">Upload optional supporting file.</div>
                      {fileById.get(f.id) ? (
                        <div className="mt-3 rounded-md border border-border bg-background px-2 py-2 text-xs">
                          <div className="font-medium">Uploaded</div>
                          <div className="mt-1 truncate">{fileById.get(f.id)?.name}</div>
                          <div className="mt-0.5 text-muted">
                            {Math.round((fileById.get(f.id)?.size ?? 0) / 1024)} KB
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>

              </CardContent>
            </Card>
          ))}

          <div className="flex justify-between gap-3">
            <Button type="button" variant="outline" onClick={addLoan}>
              + Add another loan
            </Button>
            <div className="text-xs text-muted">{isValid ? "All loan details look valid." : "Complete all required fields for each loan."}</div>
          </div>
        </div>
      ) : (
        <Card className="border-border bg-background">
          <CardContent className="pt-0">
            <div className="text-sm text-muted">No loans for this client. You can proceed to amortisation summary.</div>
          </CardContent>
        </Card>
      )}

      <StepFooter
        onBack={() => setStep(clientId, 5)}
        onSave={handleSubmit((v) => persist(v))}
        canSave={canNext}
        onNext={handleSubmit((v) => {
          persist(v);
          setStep(clientId, 7);
        })}
        canNext={canNext}
      />
    </div>
  );
}

