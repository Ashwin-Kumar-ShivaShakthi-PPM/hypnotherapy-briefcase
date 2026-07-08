"use client";

// Settings: identity, email (verify-before-switch), credits, sign out.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useAction } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { api } from "../../../convex/_generated/api";
import { SkeletonLines, TextField } from "../../ui/primitives";

function cleanError(err: unknown, fallback: string): string {
  return err instanceof Error
    ? err.message.replace(/^.*Error:\s*/, "").trim() || fallback
    : fallback;
}

function NameBlock({ currentName }: { currentName: string }) {
  const update = useMutation(api.account.updateName);
  const [name, setName] = useState(currentName);
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  return (
    <section className="border border-rule bg-paper-card/50 px-4 py-4">
      <p className="section-label mb-3">Your name</p>
      <TextField
        id="settings-name"
        label="Shown to clients and used in your AI voice"
        value={name}
        onChange={(v) => {
          setName(v);
          setState("idle");
        }}
        disabled={state === "busy"}
      />
      {name.trim() !== currentName.trim() && (
        <button
          onClick={async () => {
            setState("busy");
            setError(null);
            try {
              await update({ name });
              setState("saved");
            } catch (err) {
              setError(cleanError(err, "Couldn't save your name."));
              setState("idle");
            }
          }}
          disabled={state === "busy"}
          className="mt-3 h-11 px-5 text-[14px] text-paper font-medium disabled:opacity-60"
          style={{ background: "var(--button-primary-bg)" }}
        >
          {state === "busy" ? "Saving…" : "Save name"}
        </button>
      )}
      {state === "saved" && (
        <p className="mt-2 text-[13px] text-green">Saved.</p>
      )}
      {error && <p className="mt-2 text-[13px] text-red">{error}</p>}
    </section>
  );
}

function EmailBlock({ currentEmail }: { currentEmail: string }) {
  const request = useAction(api.accountActions.requestEmailChange);
  const confirm = useAction(api.accountActions.confirmEmailChange);
  const pending = useQuery(api.account.pendingEmailChange);
  const [newEmail, setNewEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <section className="border border-rule bg-paper-card/50 px-4 py-4">
      <p className="section-label mb-1.5">Email</p>
      <p className="text-[15px] text-ink">{currentEmail}</p>
      <p className="mt-1 text-[12.5px] text-ink-faint leading-relaxed">
        Changing your email switches your sign-in too. We send a code to the
        new address first — nothing changes until you confirm it.
      </p>

      {pending ? (
        <div className="mt-4">
          <p className="text-[14px] text-ink-muted">
            Code sent to <strong className="text-ink">{pending.newEmail}</strong>.
          </p>
          <div className="mt-2 flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit code"
              className="flex-1 h-11 px-3.5 bg-paper border border-rule text-[16px] tracking-[0.2em] text-ink focus:outline-none focus:border-accent"
            />
            <button
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  const res = await confirm({ code });
                  setMsg(`Done — you now sign in as ${res.email}.`);
                  setCode("");
                } catch (err) {
                  setError(cleanError(err, "That code didn't work."));
                } finally {
                  setBusy(false);
                }
              }}
              disabled={busy || code.trim().length !== 6}
              className="h-11 px-4 text-[14px] text-paper font-medium disabled:opacity-60"
              style={{ background: "var(--button-primary-bg)" }}
            >
              {busy ? "…" : "Confirm"}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex gap-2">
          <input
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            type="email"
            placeholder="new@address.com"
            className="flex-1 h-11 px-3.5 bg-paper border border-rule text-[15px] text-ink placeholder:text-ink-faint focus:outline-none focus:border-accent"
          />
          <button
            onClick={async () => {
              setBusy(true);
              setError(null);
              setMsg(null);
              try {
                await request({ newEmail });
                setMsg("Code sent — check the new address.");
                setNewEmail("");
              } catch (err) {
                setError(cleanError(err, "Couldn't send the code."));
              } finally {
                setBusy(false);
              }
            }}
            disabled={busy || !newEmail.trim()}
            className="h-11 px-4 text-[14px] font-medium border border-accent text-accent-deep disabled:opacity-60"
          >
            {busy ? "…" : "Change"}
          </button>
        </div>
      )}
      {msg && <p className="mt-2 text-[13px] text-green">{msg}</p>}
      {error && <p className="mt-2 text-[13px] text-red">{error}</p>}
    </section>
  );
}

function CreditsBlock() {
  const credits = useQuery(api.entitlements.creditStatus);
  if (!credits) return null;
  const pct = Math.min(100, (credits.used / credits.cap) * 100);
  return (
    <section className="border border-rule bg-paper-card/50 px-4 py-4">
      <p className="section-label mb-1.5">AI credits · free plan</p>
      <div className="flex items-baseline gap-2">
        <p className="font-display text-[30px] text-ink leading-none">
          {credits.remaining}
        </p>
        <p className="text-[13.5px] text-ink-muted">
          of {credits.cap} left this month
        </p>
      </div>
      <div className="mt-3 h-[6px] bg-paper-edge overflow-hidden">
        <div
          className="h-full transition-all"
          style={{ width: `${pct}%`, background: "var(--accent)" }}
        />
      </div>
      <p className="mt-2 text-[12.5px] text-ink-faint">
        A credit is one session recap or one prep brief. Resets{" "}
        {new Date(credits.resetsOn).toLocaleDateString(undefined, {
          month: "long",
          day: "numeric",
        })}
        . Everything else — clients, journeys, calendar, the desk — is
        unlimited and free.
      </p>
    </section>
  );
}

export default function SettingsPage() {
  const me = useQuery(api.users.me);
  const { signOut } = useAuthActions();
  const router = useRouter();

  if (me === undefined || me.role !== "practitioner") {
    return <SkeletonLines count={4} />;
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-[34px] leading-tight text-ink rise">
        Settings.
      </h1>

      <NameBlock currentName={me.practitioner!.name} />
      <EmailBlock currentEmail={me.practitioner!.email} />
      <CreditsBlock />

      <section className="border border-rule bg-paper-card/50 px-4 py-4">
        <p className="section-label mb-2">Your data</p>
        <p className="text-[13.5px] text-ink-muted leading-relaxed">
          Your data is private and encrypted. Nothing an agent drafts reaches
          a client — by email or in their journey — until you approve it at
          the desk.
        </p>
      </section>

      <button
        onClick={async () => {
          await signOut();
          router.replace("/login");
        }}
        className="w-full h-12 border border-rule text-[14.5px] font-medium text-ink-muted"
      >
        Sign out
      </button>
    </div>
  );
}
