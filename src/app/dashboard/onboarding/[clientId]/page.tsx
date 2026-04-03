"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { OnboardingShell } from "@/components/layout/OnboardingShell";
import DashboardOverview from "@/features/dashboard/DashboardOverview";
import { useAuthStore } from "@/store/useAuthStore";
import { useOnboardingStore, type OnboardingStep } from "@/store/useOnboardingStore";
import Step1ClientDetails from "@/features/onboarding/steps/Step1ClientDetails";
import Step2UploadForms from "@/features/onboarding/steps/Step2UploadForms";
import Step3TdsSummary from "@/features/onboarding/steps/Step3TdsSummary";
import Step4BankDetails from "@/features/onboarding/steps/Step4BankDetails";
import Step5BusinessExpenses from "@/features/onboarding/steps/Step5BusinessExpenses";
import Step6LoanDetails from "@/features/onboarding/steps/Step6LoanDetails";
import Step7Amortisation from "@/features/onboarding/steps/Step7Amortisation";
import Step8SubmitForm from "@/features/onboarding/steps/Step8SubmitForm";

export default function OnboardingByClientIdPage({ params }: { params: { clientId: string } }) {
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated());
  const getOrCreateClient = useOnboardingStore((s) => s.getOrCreateClient);
  const setActiveClientId = useOnboardingStore((s) => s.setActiveClientId);
  const clientState = useOnboardingStore((s) => s.byClientId[params.clientId]);
  const step = (clientState?.step ?? (params.clientId.toLowerCase() === "overview" ? 0 : 1)) as OnboardingStep;

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }
    getOrCreateClient(params.clientId);
    setActiveClientId(params.clientId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.clientId, isAuthenticated]);

  return (
    <OnboardingShell clientId={params.clientId} step={step} showFooter={false}>
      {step === 0 ? (
        <DashboardOverview />
      ) : (
        <>
          {step === 1 ? <Step1ClientDetails clientId={params.clientId} /> : null}
          {step === 2 ? <Step2UploadForms clientId={params.clientId} /> : null}
          {step === 3 ? <Step3TdsSummary clientId={params.clientId} /> : null}
          {step === 4 ? <Step4BankDetails clientId={params.clientId} /> : null}
          {step === 5 ? <Step5BusinessExpenses clientId={params.clientId} /> : null}
          {step === 6 ? <Step6LoanDetails clientId={params.clientId} /> : null}
          {step === 7 ? <Step7Amortisation clientId={params.clientId} /> : null}
          {step === 8 ? <Step8SubmitForm clientId={params.clientId} /> : null}
        </>
      )}
    </OnboardingShell>
  );
}

