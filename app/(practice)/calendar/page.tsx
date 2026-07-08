"use client";

// Calendar-lite: the week ahead as a ledger, grouped by day.
// Scheduling lives here and on each client's journey.

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { EmptyState, Sheet, SkeletonLines } from "../../ui/primitives";

function dayLabel(t: number): string {
  const d = new Date(t);
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === tomorrow.toDateString()) return "Tomorrow";
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

function fmtTime(t: number): string {
  return new Date(t).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function ScheduleFromCalendarSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const clients = useQuery(api.clients.listForPractitioner, open ? {} : "skip");
  const schedule = useMutation(api.appointments.schedule);
  const [clientId, setClientId] = useState("");
  const [episodeId, setEpisodeId] = useState("");
  const [when, setWhen] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedClient = (clients ?? []).find((c) => c._id === clientId);
  const activeEpisodes = (selectedClient?.episodes ?? []).filter(
    (e) => e.status === "active"
  );
  const effectiveEpisode = episodeId || activeEpisodes[0]?._id || "";

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await schedule({
        clientId: clientId as Id<"clients">,
        episodeId: effectiveEpisode as Id<"episodes">,
        scheduledFor: new Date(when).getTime(),
      });
      setClientId("");
      setEpisodeId("");
      setWhen("");
      onClose();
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

  return (
    <Sheet open={open} onClose={onClose} title="Schedule a session">
      <div className="space-y-4">
        <div>
          <p className="section-label mb-1.5">Client</p>
          <select
            value={clientId}
            onChange={(e) => {
              setClientId(e.target.value);
              setEpisodeId("");
            }}
            className="w-full h-11 px-3 bg-paper-card border border-rule text-[15px] text-ink focus:outline-none focus:border-accent"
          >
            <option value="">Choose a client…</option>
            {(clients ?? []).map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        {selectedClient && activeEpisodes.length > 1 && (
          <div>
            <p className="section-label mb-1.5">Episode</p>
            <select
              value={effectiveEpisode}
              onChange={(e) => setEpisodeId(e.target.value)}
              className="w-full h-11 px-3 bg-paper-card border border-rule text-[15px] text-ink focus:outline-none focus:border-accent"
            >
              {activeEpisodes.map((ep) => (
                <option key={ep._id} value={ep._id}>
                  {ep.episodeTitle}
                </option>
              ))}
            </select>
          </div>
        )}
        {selectedClient && activeEpisodes.length === 0 && (
          <p className="text-[13.5px] text-amber">
            {selectedClient.name} has no active episode — open one from their
            journey first.
          </p>
        )}
        <div>
          <p className="section-label mb-1.5">When</p>
          <input
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            className="w-full h-11 px-3 bg-paper-card border border-rule text-[15px] text-ink focus:outline-none focus:border-accent"
          />
        </div>
        <button
          onClick={submit}
          disabled={busy || !clientId || !effectiveEpisode || !when}
          className="w-full h-12 text-paper font-medium disabled:opacity-60"
          style={{ background: "var(--button-primary-bg)" }}
        >
          {busy ? "Scheduling…" : "Add to calendar"}
        </button>
        {error && <p className="text-[14px] text-red">{error}</p>}
      </div>
    </Sheet>
  );
}

export default function CalendarPage() {
  const upcoming = useQuery(api.appointments.upcoming);
  const setStatus = useMutation(api.appointments.setStatus);
  const [adding, setAdding] = useState(false);

  const grouped = useMemo(() => {
    const groups = new Map<string, NonNullable<typeof upcoming>>();
    for (const a of upcoming ?? []) {
      const key = dayLabel(a.scheduledFor);
      const list = groups.get(key) ?? [];
      list.push(a);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [upcoming]);

  return (
    <div>
      <div className="flex items-end justify-between gap-4 rise">
        <h1 className="font-display text-[34px] leading-tight text-ink">
          The week ahead.
        </h1>
        <button
          onClick={() => setAdding(true)}
          className="shrink-0 h-11 px-4 text-[14px] text-paper font-medium"
          style={{ background: "var(--button-primary-bg)" }}
        >
          + Schedule
        </button>
      </div>

      <div className="mt-6">
        {upcoming === undefined && <SkeletonLines count={5} />}

        {upcoming && upcoming.length === 0 && (
          <EmptyState
            headline="Nothing scheduled."
            body="When you schedule a session it appears here and on the desk — with a one-tap prep brief before you step in."
            action={
              <button
                onClick={() => setAdding(true)}
                className="inline-flex h-11 items-center px-5 text-paper font-medium"
                style={{ background: "var(--button-primary-bg)" }}
              >
                Schedule a session
              </button>
            }
          />
        )}

        <div className="space-y-6">
          {grouped.map(([day, appts]) => (
            <section key={day}>
              <p className="section-label mb-2">{day}</p>
              <div className="divide-y divide-border-tertiary border-y border-border-tertiary">
                {appts.map((a) => (
                  <div
                    key={a._id}
                    className="flex items-center justify-between gap-3 py-3 px-1"
                  >
                    <div className="min-w-0">
                      <p className="text-[15px] text-ink truncate">
                        <span className="font-medium">{fmtTime(a.scheduledFor)}</span>
                        {" · "}
                        <Link
                          href={`/clients/${a.clientId}`}
                          className="underline underline-offset-2 decoration-border-tertiary"
                        >
                          {a.clientName}
                        </Link>
                      </p>
                      <p className="text-[12.5px] text-ink-faint truncate">
                        {a.episodeTitle}
                        {a.hasPrep && " · prep ready"}
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        setStatus({ appointmentId: a._id, status: "cancelled" })
                      }
                      className="shrink-0 text-[12.5px] text-ink-faint underline underline-offset-2"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      <ScheduleFromCalendarSheet open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
