"use client";

import { Button } from "@/components/ui/button";

export function StepFooter({
  onBack,
  onSave,
  onNext,
  canSave = false,
  canNext = false
}: {
  onBack: () => void;
  onSave?: () => void;
  onNext?: () => void;
  canSave?: boolean;
  canNext?: boolean;
}) {
  return (
    <div className="border-t border-border px-6 py-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={onBack}>
            &lt; Back
          </Button>
        </div>
        <div className="flex items-center gap-3">
          {onSave ? (
            <Button variant="outline" onClick={onSave} disabled={!canSave}>
              Save
            </Button>
          ) : null}
          {onNext ? (
            <Button onClick={onNext} disabled={!canNext}>
              Next
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

