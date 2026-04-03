import type { OnboardingStep } from "@/store/useOnboardingStore";

export const onboardingSteps: Array<{ step: Exclude<OnboardingStep, 0>; label: string }> = [
  { step: 1, label: "Client Detail" },
  { step: 2, label: "Upload Forms" },
  { step: 3, label: "TDS Summary" },
  { step: 4, label: "Upload Bank Statement" },
  { step: 5, label: "Business Expenses" },
  { step: 6, label: "Loan Details" },
  { step: 7, label: "Amortisation" },
  { step: 8, label: "Submit Form" }
];

