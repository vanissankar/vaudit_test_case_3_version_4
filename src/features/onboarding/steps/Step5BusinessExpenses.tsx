"use client";

import { useEffect, useMemo } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { StepFooter } from "@/features/onboarding/components/StepFooter";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const schema = z.object({
  items: z
    .array(
      z.object({
        id: z.string(),
        label: z.string().trim().min(1, "Expense name is required"),
        amount: z
          .union([z.number().nonnegative(), z.string().min(1)])
          .transform((v) => (typeof v === "number" ? v : Number(v)))
          .refine((n) => Number.isFinite(n) && n >= 0, "Amount must be >= 0")
      })
    )
    .min(3)
});

type FormValues = z.infer<typeof schema>;

export default function Step5BusinessExpenses({ clientId }: { clientId: string }) {
  const setStep = useOnboardingStore((s) => s.setStep);
  const storedItems = useOnboardingStore((s) => s.byClientId[clientId]?.businessExpenses.items);

  const items = storedItems ?? [];

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: {
      items: items.map((it) => ({
        id: it.id,
        label: it.label,
        amount: it.amount as any
      }))
    }
  });

  const {
    control,
    register,
    handleSubmit,
    formState: { isValid },
    reset
  } = form;

  const { fields, append } = useFieldArray({
    control,
    name: "items"
  });

  useEffect(() => {
    reset({
      items: (storedItems ?? []).map((it) => ({
        id: it.id,
        label: it.label,
        amount: it.amount as any
      }))
    });
  }, [clientId, reset, storedItems]);

  const persist = (values: FormValues) => {
    useOnboardingStore.setState((state) => {
      const current = state.byClientId[clientId];
      if (!current) return state;
      const normalized = values.items.map((i) => ({
        id: i.id,
        label: i.label,
        amount: i.amount as number
      }));
      return {
        ...state,
        byClientId: {
          ...state.byClientId,
          [clientId]: {
            ...current,
            businessExpenses: { items: normalized }
          }
        }
      };
    });
  };

  const addMore = () => {
    append({
      id: `expense-${Date.now()}`,
      label: "",
      amount: ""
    } as any);
  };

  const canNext = isValid;

  return (
    <div className="flex flex-col gap-6 px-6 py-6">
      <div>
        <h2 className="text-xl font-semibold">Business Expenses</h2>
        <div className="mt-1 text-sm text-muted">Section 5</div>
      </div>

      <Card className="border-border bg-background">
        <CardHeader>
          <CardTitle className="text-base">Expense Inputs</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <form
            className="flex flex-col gap-5"
            onSubmit={handleSubmit(() => {
              /* handled via footer */
            })}
          >
            {fields.map((f, idx) => (
              <div key={f.id} className="grid gap-3 md:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor={`items.${idx}.label}`}>Expense Name</Label>
                  <Input id={`items.${idx}.label`} placeholder={idx < 3 ? f.label : "e.g., Professional Fees"} {...register(`items.${idx}.label` as const)} />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor={`items.${idx}.amount`}>Amount (INR)</Label>
                  <Input
                    id={`items.${idx}.amount`}
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    {...register(`items.${idx}.amount` as const, { valueAsNumber: true })}
                  />
                </div>
              </div>
            ))}

            <div className="flex items-center justify-between gap-3">
              <Button type="button" variant="outline" onClick={addMore}>
                * Add More Expenses (dynamic fields)
              </Button>
              <div className="text-xs text-muted">
                {isValid ? "All required expense fields are valid." : "Fill in all expense amounts to continue."}
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      <StepFooter
        onBack={() => setStep(clientId, 4)}
        onSave={handleSubmit((v) => persist(v))}
        canSave={canNext}
        onNext={handleSubmit((v) => {
          persist(v);
          setStep(clientId, 6);
        })}
        canNext={canNext}
      />
    </div>
  );
}

