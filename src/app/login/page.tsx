"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { api } from "@/lib/axios";
import { useAuthStore } from "@/store/useAuthStore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const schema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required")
});

function SvgUser() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M20 21a8 8 0 0 0-16 0"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function SvgEye({ open }: { open: boolean }) {
  if (!open) {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M3 3l18 18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path
          d="M10.5 10.5a3 3 0 0 0 4 4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M9.8 5.1A10.7 10.7 0 0 1 12 5c7 0 10 7 10 7a17.4 17.4 0 0 1-3.2 4.3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M6.2 6.2C3.7 8.3 2 12 2 12s3 7 10 7c1.1 0 2.2-.2 3.1-.6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M12 15a3 3 0 1 0-3-3 3 3 0 0 0 3 3Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);

  const [passwordVisible, setPasswordVisible] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const resolver = useMemo(() => zodResolver(schema), []);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<z.infer<typeof schema>>({
    resolver
  });

  const onSubmit = async (values: z.infer<typeof schema>) => {
    setServerError(null);
    const res = await api.post("/api/auth/login", values);
    if (!res.data.ok) {
      setServerError(res.data.message ?? "Login failed");
      return;
    }
    login(res.data.username);
    router.push("/dashboard/onboarding/overview");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md border-border shadow-card">
        <CardHeader>
          <CardTitle className="text-center text-2xl font-semibold">Login</CardTitle>
          <div className="mt-2 text-center text-sm text-muted">
            Enter your credentials to access the portal
          </div>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)}>
            <div className="grid gap-2">
              <Label htmlFor="username">Username</Label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
                  <SvgUser />
                </div>
                <Input
                  id="username"
                  placeholder="Enter username"
                  className="pl-9"
                  autoComplete="username"
                  {...register("username")}
                />
              </div>
              {errors.username ? (
                <div className="text-xs text-red-700">{errors.username.message}</div>
              ) : null}
            </div>

            <div className="grid gap-2">
              <div className="flex items-baseline justify-between gap-3">
                <Label htmlFor="password">Password</Label>
                <button
                  type="button"
                  className="text-xs text-muted hover:text-foreground"
                  onClick={() => {
                    // Link intentionally non-functional in this demo build.
                  }}
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={passwordVisible ? "text" : "password"}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  {...register("password")}
                  className="pr-10"
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-2 inline-flex items-center text-muted hover:text-foreground"
                  onClick={() => setPasswordVisible((v) => !v)}
                  aria-label={passwordVisible ? "Hide password" : "Show password"}
                >
                  <SvgEye open={passwordVisible} />
                </button>
              </div>
              {errors.password ? <div className="text-xs text-red-700">{errors.password.message}</div> : null}
            </div>

            {serverError ? (
              <div className="rounded-md border border-red-600/30 bg-red-600/10 p-3 text-sm text-red-700">
                {serverError}
              </div>
            ) : null}

            <Button type="submit" disabled={isSubmitting} className="mt-2 h-10">
              {isSubmitting ? "Logging in..." : "LOGIN"}
            </Button>

            <div className="mt-2 text-center text-[11px] text-muted">
              By logging in, you agree to our terms of service and data privacy guidelines for client data
              handling.
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

