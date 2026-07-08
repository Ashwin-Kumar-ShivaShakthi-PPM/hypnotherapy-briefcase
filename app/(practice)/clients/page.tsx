"use client";

// Clients: a searchable register. One line per person — name, where they
// are, when you last saw them. Tap through to the journey.

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useAction } from "convex/react";
import { api } from "../../../convex/_generated/api";
import {
  EmptyState,
  Sheet,
  SkeletonLines,
  SignalDot,
  TextField,
  TextareaField,
} from "../../ui/primitives";

function fmtDate(t: number | null): string {
  if (!t) return "—";
  return new Date(t).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function AddClientSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const create = useAction(api.onboarding.createClientAndWelcome);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [episodeTitle, setEpisodeTitle] = useState("");
  const [presentingIssue, setPresentingIssue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{
    inviteCode: string;
    emailSent: boolean;
  } | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await create({
        name,
        email,
        episodeTitle: episodeTitle.trim() || "Initial engagement",
        presentingIssue,
      });
      setDone({ inviteCode: res.inviteCode, emailSent: res.emailSent });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message.replace(/^.*Error:\s*/, "")
          : "Something went wrong."
      );
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    setName("");
    setEmail("");
    setEpisodeTitle("");
    setPresentingIssue("");
    setDone(null);
    setError(null);
    onClose();
  };

  return (
    <Sheet open={open} onClose={close} title="A new client">
      {done ? (
        <div>
          <p className="font-display text-[22px] text-ink">
            {name.split(" ")[0]} is in your register.
          </p>
          <p className="mt-2 text-[14px] text-ink-muted leading-relaxed">
            {done.emailSent
              ? "Their welcome email is on its way with the intake link and invite code below."
              : "The welcome email couldn't be sent just now — share the invite code below directly."}
          </p>
          <div className="mt-5 border border-rule bg-paper-card px-4 py-4 text-center">
            <p className="section-label mb-1">Invite code</p>
            <p className="font-display text-[30px] tracking-[0.2em] text-accent-deep">
              {done.inviteCode}
            </p>
          </div>
          <button
            onClick={close}
            className="mt-5 w-full h-12 text-paper font-medium"
            style={{ background: "var(--button-primary-bg)" }}
          >
            Done
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <TextField
            id="new-client-name"
            label="Name"
            required
            value={name}
            onChange={setName}
            placeholder="Full name"
            disabled={busy}
          />
          <TextField
            id="new-client-email"
            label="Email"
            type="email"
            required
            value={email}
            onChange={setEmail}
            placeholder="them@example.com"
            disabled={busy}
          />
          <TextField
            id="new-episode-title"
            label="Episode — what are you working on?"
            value={episodeTitle}
            onChange={setEpisodeTitle}
            placeholder="e.g. Sleep and rest"
            disabled={busy}
            hint="Every client journey is organised into episodes — distinct challenges you work through together."
          />
          <TextareaField
            id="new-presenting"
            label="Presenting issue, in a line"
            required
            value={presentingIssue}
            onChange={setPresentingIssue}
            rows={2}
            placeholder="What brings them to you?"
            disabled={busy}
          />
          <button
            onClick={submit}
            disabled={busy || !name.trim() || !email.trim() || !presentingIssue.trim()}
            className="w-full h-12 text-paper font-medium disabled:opacity-60"
            style={{ background: "var(--button-primary-bg)" }}
          >
            {busy ? "Opening their file…" : "Add client & send welcome"}
          </button>
          {error && <p className="text-[14px] text-red">{error}</p>}
        </div>
      )}
    </Sheet>
  );
}

export default function ClientsPage() {
  const clients = useQuery(api.clients.listForPractitioner);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);

  const filtered = useMemo(() => {
    const list = clients ?? [];
    const needle = q.trim().toLowerCase();
    const sorted = [...list].sort(
      (a, b) => (b.lastSessionAt ?? b.createdAt) - (a.lastSessionAt ?? a.createdAt)
    );
    if (!needle) return sorted;
    return sorted.filter(
      (c) =>
        c.name.toLowerCase().includes(needle) ||
        c.email.toLowerCase().includes(needle)
    );
  }, [clients, q]);

  return (
    <div>
      <div className="flex items-end justify-between gap-4 rise">
        <h1 className="font-display text-[34px] leading-tight text-ink">
          Clients.
        </h1>
        <button
          onClick={() => setAdding(true)}
          className="shrink-0 h-11 px-4 text-[14px] text-paper font-medium"
          style={{ background: "var(--button-primary-bg)" }}
        >
          + New client
        </button>
      </div>

      {clients && clients.length > 4 && (
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name or email…"
          className="mt-5 w-full h-11 px-4 bg-paper-card border border-rule text-[15px] text-ink placeholder:text-ink-faint focus:outline-none focus:border-accent"
        />
      )}

      <div className="mt-5">
        {clients === undefined && <SkeletonLines count={5} />}

        {clients && clients.length === 0 && (
          <EmptyState
            headline="Your register is empty."
            body="Add your first client — we'll open their file, start their first episode, and send them a welcome with their intake link."
            action={
              <button
                onClick={() => setAdding(true)}
                className="inline-flex h-11 items-center px-5 text-paper font-medium"
                style={{ background: "var(--button-primary-bg)" }}
              >
                Add your first client
              </button>
            }
          />
        )}

        <div className="divide-y divide-border-tertiary border-y border-border-tertiary">
          {filtered.map((c) => {
            const activeEpisode = c.episodes.find((e) => e.status === "active");
            return (
              <Link
                key={c._id}
                href={`/clients/${c._id}`}
                className="flex items-center justify-between gap-3 py-3.5 px-1 active:bg-paper-card/60"
              >
                <div className="min-w-0">
                  <p className="text-[15.5px] font-medium text-ink truncate">
                    {c.name}
                  </p>
                  <p className="text-[12.5px] text-ink-faint truncate">
                    {activeEpisode
                      ? activeEpisode.episodeTitle
                      : "No active episode"}
                    {" · "}
                    {c.sessionCount} session{c.sessionCount === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <SignalDot signal={c.latestRecap?.engagementSignal ?? null} />
                  <p className="mt-0.5 text-[11.5px] text-ink-faint">
                    {c.nextScheduledAt
                      ? `Next ${fmtDate(c.nextScheduledAt)}`
                      : c.lastSessionAt
                        ? `Last ${fmtDate(c.lastSessionAt)}`
                        : "New"}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      <AddClientSheet open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
