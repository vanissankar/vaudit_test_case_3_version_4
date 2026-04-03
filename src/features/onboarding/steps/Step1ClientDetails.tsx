"use client";

import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { StepFooter } from "@/features/onboarding/components/StepFooter";
import { useOnboardingStore, type ClientDetails } from "@/store/useOnboardingStore";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

function financialYearFromAssessmentYear(assessmentYear: string) {
  const start = Number(assessmentYear.split("-")[0]);
  if (!Number.isFinite(start)) return "";
  // Python extractor expects FY in "YYYY-YY" format (e.g. 2024-25).
  return `${start - 1}-${String(start).slice(-2)}`;
}

const schema = z.object({
  panNumber: z.string().trim().toUpperCase().regex(panRegex, "PAN must be in the format AAAAA9999A"),
  dateOfBirth: z
    .string()
    .min(1, "Date of Birth is required")
    .refine((v) => {
      const d = new Date(v);
      return !Number.isNaN(d.getTime());
    }, "Enter a valid date"),
  proprietaryConcernName: z.string().trim().optional().default(""),
  clientNameAsPerPan: z.string().trim().optional().default(""),
  assessmentYear: z.string().min(1, "Assessment Year is required")
});

type FormValues = z.infer<typeof schema>;

function buildAssessmentYears() {
  // Cover a realistic range without requiring user edits.
  const years: string[] = [];
  for (let start = 2020; start <= 2032; start++) {
    const end = String(start + 1).slice(-2);
    years.push(`${start}-${end}`);
  }
  return years;
}

export default function Step1ClientDetails({ clientId }: { clientId: string }) {
  const clientDetails = useOnboardingStore((s) => s.byClientId[clientId]?.clientDetails);
  const setStep = useOnboardingStore((s) => s.setStep);

  const getOrCreateClient = useOnboardingStore((s) => s.getOrCreateClient);

  useEffect(() => {
    getOrCreateClient(clientId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  const assessmentYears = useMemo(() => buildAssessmentYears(), []);

  const initialValues: FormValues = useMemo(() => {
    const c = clientDetails;
    return {
      panNumber: c?.panNumber ?? "",
      dateOfBirth: c?.dateOfBirth ?? "",
      proprietaryConcernName: c?.proprietaryConcernName ?? "",
      clientNameAsPerPan: c?.clientNameAsPerPan ?? "",
      assessmentYear: c?.assessmentYear ?? assessmentYears[assessmentYears.length - 1]
    };
  }, [clientDetails, assessmentYears]);

  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
    reset
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: initialValues
  });

  useEffect(() => {
    reset(initialValues);
  }, [initialValues, reset]);

  const financialYear = useMemo(() => {
    const ay = (initialValues.assessmentYear || "").trim();
    if (!ay) return "";
    return financialYearFromAssessmentYear(ay);
  }, [initialValues.assessmentYear]);

  const persistValues = (values: FormValues) => {
    const fy = financialYearFromAssessmentYear(values.assessmentYear);
    useOnboardingStore.setState((state) => {
      const current = state.byClientId[clientId];
      if (!current) return state;
      return {
        ...state,
        byClientId: {
          ...state.byClientId,
          [clientId]: {
            ...current,
            clientDetails: {
              ...current.clientDetails,
              ...values,
              financialYear: fy
            }
          }
        }
      };
    });
  };

  const canNext = isValid;
  const onSubmit = (values: FormValues) => {
    persistValues(values);
    setStep(clientId, 2);
  };

  return (
    <form
      className="flex flex-col gap-6 px-6 py-6"
      onSubmit={(e) => {
        e.preventDefault();
        handleSubmit(onSubmit)();
      }}
    >
      <div className="rounded-lg border border-border bg-background shadow-card">
        <CardHeader>
          <CardTitle>Primary Identification</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-6 text-sm text-muted">Please provide the basic identity and tax assessment period details for the client.</div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="panNumber">
                PAN Number <span className="text-muted">*</span>
              </Label>
              <Input id="panNumber" placeholder="AAAAA1234A" className="font-mono" {...register("panNumber")} />
              <div className="text-xs text-muted">Permanent Account Number (10 alphanumeric characters)</div>
              {errors.panNumber ? <div className="text-xs text-red-700">{errors.panNumber.message}</div> : null}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="dateOfBirth">
                Date of Birth <span className="text-muted">*</span>
              </Label>
              <Input id="dateOfBirth" type="date" {...register("dateOfBirth")} />
              {errors.dateOfBirth ? <div className="text-xs text-red-700">{errors.dateOfBirth.message}</div> : null}
            </div>

            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="proprietaryConcernName">Proprietary Concern Name</Label>
              <Input id="proprietaryConcernName" placeholder="e.g., Global Trading Solutions" {...register("proprietaryConcernName")} />
              <div className="text-xs text-muted">Leave blank if the client is an individual without a trade name.</div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="clientNameAsPerPan">Client Name (as per PAN)</Label>
              <Input id="clientNameAsPerPan" placeholder="Full name as printed on PAN" {...register("clientNameAsPerPan")} />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="assessmentYear">
                Assessment Year <span className="text-muted">*</span>
              </Label>
              <select
                id="assessmentYear"
                className="flex h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-foreground/20"
                {...register("assessmentYear")}
              >
                {assessmentYears.map((ay) => (
                  <option key={ay} value={ay}>
                    {ay}
                  </option>
                ))}
              </select>
              {errors.assessmentYear ? <div className="text-xs text-red-700">{errors.assessmentYear.message}</div> : null}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="financialYear">Financial Year</Label>
              <Input id="financialYear" value={financialYear} disabled className="bg-muted/30" />
              <div className="text-xs text-muted">Auto-calculated from Assessment Year.</div>
            </div>
          </div>
        </CardContent>
      </div>

      <StepFooter
        onBack={() => setStep(clientId, 0)}
        onSave={() => handleSubmit((v) => persistValues(v))()}
        onNext={() => handleSubmit(onSubmit)()}
        canSave={canNext}
        canNext={canNext}
      />
    </form>
  );
}

