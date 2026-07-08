"use client";

// Role router + the graceful no-profile state (launch-blocking fix).
// The old build spun "Finding your Briefcase…" forever for a logged-in user
// with no profile. Now that state gets a real setup screen: finish creating
// a practitioner profile, or claim a client invite — right here.

import { FormEvent, useEffect, useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { api } from "../../convex/_generated/api";
import {
  AuthShell,
  ErrorMessage,
  PrimaryButton,
  Spinner,
  TextField,
} from "../ui/primitives";

function SetupScreen({ userEmail }: { userEmail: string }) {
  const router = useRouter();
  const createPractitioner = useMutation(api.users.createPractitionerProfile);
  const claimClient = useMutation(api.users.claimClientProfile);
  const [mode, setMode] = useState<"practitioner" | "client">("practitioner");
  const [name, setName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (mode === "practitioner") {
        await createPractitioner({ name: name.trim(), email: userEmail });
        router.replace("/desk");
      } else {
        await claimClient({
          name: name.trim(),
          email: userEmail,
          inviteCode: inviteCode.trim(),
        });
        router.replace("/portal");
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message.replace(/^.*Error:\s*/, "").trim()
          : "";
      setError(msg || "Something went wrong. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="One last step"
      headline={
        <>
          Your account exists — <span className="italic">let's finish it.</span>
        </>
      }
    >
      <p className="text-[14.5px] text-ink-muted leading-relaxed -mt-2 mb-6">
        You're signed in as <strong className="text-ink">{userEmail}</strong>,
        but the account isn't attached to a practice yet. Two ways in:
      </p>

      <div className="grid grid-cols-2 gap-2 mb-6">
        <button
          type="button"
          onClick={() => setMode("practitioner")}
          className={`h-11 text-[13.5px] font-medium border ${
            mode === "practitioner"
              ? "border-accent bg-accent-soft text-accent-deep"
              : "border-rule text-ink-muted"
          }`}
        >
          I'm a practitioner
        </button>
        <button
          type="button"
          onClick={() => setMode("client")}
          className={`h-11 text-[13.5px] font-medium border ${
            mode === "client"
              ? "border-accent bg-accent-soft text-accent-deep"
              : "border-rule text-ink-muted"
          }`}
        >
          I have an invite code
        </button>
      </div>

      <form onSubmit={submit} className="space-y-5">
        <TextField
          id="setup-name"
          label="Your name"
          required
          value={name}
          onChange={setName}
          autoComplete="name"
          disabled={submitting}
        />
        {mode === "client" && (
          <TextField
            id="setup-invite"
            label="Invite code from your practitioner"
            required
            value={inviteCode}
            onChange={setInviteCode}
            disabled={submitting}
            placeholder="6-digit code"
          />
        )}
        <PrimaryButton type="submit" disabled={submitting} full>
          {submitting
            ? "Setting up…"
            : mode === "practitioner"
              ? "Open my Briefcase"
              : "Open my journey"}
        </PrimaryButton>
        <ErrorMessage>{error}</ErrorMessage>
      </form>
    </AuthShell>
  );
}

export default function HandoffPage() {
  const me = useQuery(api.users.me);
  const router = useRouter();

  useEffect(() => {
    if (me === undefined) return;
    if (me.role === "practitioner") router.replace("/desk");
    else if (me.role === "client") router.replace("/portal");
    else if (me.role === "none") router.replace("/login");
    // "unclaimed" renders the setup screen below — no redirect loop.
  }, [me, router]);

  if (me !== undefined && me.role === "unclaimed") {
    return <SetupScreen userEmail={me.user?.email ?? ""} />;
  }

  return (
    <div className="min-h-dvh flex items-center justify-center paper-grain">
      <Spinner label="Finding your Briefcase…" />
    </div>
  );
}
