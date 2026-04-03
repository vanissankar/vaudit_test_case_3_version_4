"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { useAuthStore } from "@/store/useAuthStore";
import { useOnboardingStore, type OnboardingStep } from "@/store/useOnboardingStore";
import { onboardingSteps } from "@/features/onboarding/stepMeta";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function Icon({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex h-4 w-4 items-center justify-center text-muted">{children}</span>;
}

function SvgDashboard() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 13h6V4H4v9Zm10 7h6V11h-6v9ZM4 20h6v-5H4v5Zm10-9h6V4h-6v7Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function SvgChevronRight() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m10 17 5-5-5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SvgFile() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M14 2v6h6" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export function Sidebar({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(true);
  const step = useOnboardingStore((s) => s.byClientId[clientId]?.step ?? 1);
  const logout = useAuthStore((s) => s.logout);

  const activeLabel = useMemo(() => {
    const match = onboardingSteps.find((x) => x.step === (step as OnboardingStep));
    return match?.label ?? "";
  }, [step]);

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-border bg-background">
      <div className="p-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-muted/60 text-foreground font-semibold">
            Va
          </span>
          <div className="leading-tight">
            <div className="text-sm font-semibold">VAudit</div>
            <div className="text-xs text-muted">Client Onboarding</div>
          </div>
        </div>
      </div>

      <nav className="flex flex-col gap-2 px-3 pb-3">
        <button
          onClick={() => router.push("/dashboard/onboarding/overview")}
          className={cn(
            "flex items-center gap-3 rounded-md px-2 py-2 text-sm transition-colors hover:bg-muted/30",
            step === 0 && "bg-muted/30"
          )}
        >
          <Icon>
            <SvgDashboard />
          </Icon>
          Dashboard
        </button>

        <div className="mt-1 rounded-md bg-background px-2 py-2">
          <button
            className="flex w-full items-center justify-between text-left text-sm font-medium"
            onClick={() => setExpanded((v) => !v)}
          >
            <span className="flex items-center gap-3">
              <Icon>
                <SvgFile />
              </Icon>
              Client Onboarding
            </span>
            <span className={cn("transition-transform", expanded ? "rotate-90" : "rotate-0")}>
              <SvgChevronRight />
            </span>
          </button>

          {expanded ? (
            <div className="mt-2 space-y-1">
              {onboardingSteps.map((s) => (
                <button
                  key={s.step}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-2 py-2 text-xs transition-colors hover:bg-muted/30",
                    step === s.step && "bg-muted/30 font-semibold text-foreground"
                  )}
                  onClick={() => useOnboardingStore.getState().setStep(clientId, s.step)}
                >
                  <span>{s.step}. {s.label}</span>
                  <span className="text-[10px] text-muted">{step === s.step ? "Active" : ""}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-2 text-xs text-muted">{activeLabel}</div>
          )}
        </div>
      </nav>

      <div className="mt-auto p-3">
        <Button
          variant="outline"
          className="w-full justify-center"
          onClick={() => {
            logout();
            router.push("/login");
          }}
        >
          Logout
        </Button>
      </div>
    </aside>
  );
}

