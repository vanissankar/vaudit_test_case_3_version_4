"use client";

import { ReactNode } from "react";
import { useRouter } from "next/navigation";

import { Sidebar } from "@/components/layout/Sidebar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/useAuthStore";
import type { OnboardingStep } from "@/store/useOnboardingStore";

function AvatarChip() {
  const user = useAuthStore((s) => s.user);
  const initials = user?.username?.slice(0, 2).toUpperCase() || "U";

  return (
    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-muted/60 text-xs font-semibold">
      {initials}
    </div>
  );
}

export function OnboardingShell({
  clientId,
  step,
  children,
  onBack,
  onNext,
  onSave,
  canSave,
  canNext,
  showFooter = true
}: {
  clientId: string;
  step: OnboardingStep;
  children: ReactNode;
  onBack?: () => void;
  onNext?: () => void;
  onSave?: () => void;
  canSave?: boolean;
  canNext?: boolean;
  showFooter?: boolean;
}) {
  const router = useRouter();

  const showSidebar = step !== 0;
  const showStepFooter = step !== 0 && showFooter;

  return (
    <div className="min-h-screen bg-background">
      <div className="flex">
        {showSidebar ? <Sidebar clientId={clientId} /> : null}

        <main className={cn("flex min-w-0 flex-1 flex-col", showSidebar ? "" : "px-6")}>
          <header className="flex items-center justify-between border-b border-border px-6 py-4">
            <div className="flex items-center gap-2">
              {step === 0 ? <h1 className="text-sm font-semibold text-muted">Dashboard Overview</h1> : <div />}
            </div>

            <div className="flex items-center gap-4">
              <AvatarChip />
            </div>
          </header>

          <div className="flex-1">{children}</div>

          {showStepFooter ? (
            <footer className="border-t border-border px-6 py-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Button variant="outline" onClick={() => (onBack ? onBack() : router.back())}>
                    &lt; Back
                  </Button>
                </div>
                <div className="flex items-center gap-3">
                  {onSave ? (
                    <Button variant="outline" onClick={() => onSave()} disabled={!canSave}>
                      Save
                    </Button>
                  ) : null}
                  {onNext ? (
                    <Button onClick={() => onNext()} disabled={!canNext}>
                      Next
                    </Button>
                  ) : null}
                </div>
              </div>
            </footer>
          ) : null}
        </main>
      </div>
    </div>
  );
}

