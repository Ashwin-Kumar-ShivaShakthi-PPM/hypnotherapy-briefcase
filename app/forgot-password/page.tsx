"use client";

// Forgot password (launch-blocking fix). Two steps:
//  1. email → we send an 8-digit code (same message whether or not an
//     account exists — no enumeration)
//  2. code + new password → signed in.

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useAuthActions } from "@convex-dev/auth/react";
import { useRouter } from "next/navigation";
import {
  AuthShell,
  ErrorMessage,
  PrimaryButton,
  TextField,
} from "../ui/primitives";

export default function ForgotPasswordPage() {
  const { signIn } = useAuthActions();
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestCode = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await signIn("password", {
        email: email.trim().toLowerCase(),
        flow: "reset",
      });
    } catch {
      // Deliberately swallowed: the next screen reads the same whether or
      // not an account exists, so addresses can't be probed here.
    }
    setStep("code");
    setSubmitting(false);
  };

  const confirmReset = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await signIn("password", {
        email: email.trim().toLowerCase(),
        code: code.trim(),
        newPassword,
        flow: "reset-verification",
      });
      router.replace("/handoff");
    } catch {
      setError(
        "That code didn't work. Check it and try again — or request a fresh one. Codes expire after 15 minutes."
      );
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Reset your password"
      headline={
        step === "email" ? (
          <>
            Locked out? <span className="italic">It happens.</span>
          </>
        ) : (
          <>
            Check your <span className="italic">inbox.</span>
          </>
        )
      }
      footer={
        <p className="text-[14px] text-ink-muted">
          Remembered it?{" "}
          <Link href="/login" className="text-teal underline">
            Sign in
          </Link>
          .
        </p>
      }
    >
      {step === "email" ? (
        <form onSubmit={requestCode} className="space-y-5">
          <TextField
            id="reset-email"
            label="Your account email"
            type="email"
            required
            value={email}
            onChange={setEmail}
            autoComplete="email"
            disabled={submitting}
            placeholder="you@practice.com"
          />
          <PrimaryButton type="submit" disabled={submitting} full>
            {submitting ? "Sending…" : "Email me a reset code"}
          </PrimaryButton>
          <p className="text-[13px] text-ink-faint leading-relaxed">
            If an account exists for that address, a code arrives within a
            minute. It expires after 15 minutes.
          </p>
        </form>
      ) : (
        <form onSubmit={confirmReset} className="space-y-5">
          <p className="text-[14px] text-ink-muted leading-relaxed">
            If an account exists for{" "}
            <strong className="text-ink">{email.trim().toLowerCase()}</strong>,
            we've emailed it an 8-digit code.
          </p>
          <TextField
            id="reset-code"
            label="Reset code"
            required
            value={code}
            onChange={setCode}
            disabled={submitting}
            placeholder="12345678"
            autoComplete="one-time-code"
          />
          <TextField
            id="reset-new-password"
            label="New password"
            type="password"
            required
            value={newPassword}
            onChange={setNewPassword}
            disabled={submitting}
            autoComplete="new-password"
            hint="At least 8 characters."
          />
          <PrimaryButton type="submit" disabled={submitting} full>
            {submitting ? "Resetting…" : "Set new password & sign in"}
          </PrimaryButton>
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setCode("");
              setError(null);
            }}
            className="text-[13.5px] text-ink-muted underline underline-offset-2"
          >
            Use a different email or resend the code
          </button>
          <ErrorMessage>{error}</ErrorMessage>
        </form>
      )}
    </AuthShell>
  );
}
