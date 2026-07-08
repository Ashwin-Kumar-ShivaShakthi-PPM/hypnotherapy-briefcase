"use client";

// The desk. One glance: what needs your sign-off, and who's next.
// A morning stack of paper slips — clear them one by one.

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useAction } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import {
  EmptyState,
  Sheet,
  SkeletonLines,
  SignalDot,
} from "../../ui/primitives";
import {
  sanitizeEmailHtml,
  htmlToEditableText,
} from "../../../lib/sanitizeHtml";

type PendingItem = FunctionReturnType<typeof api.desk.pending>[number];

function timeAgo(t: number): string {
  const mins = Math.floor((Date.now() - t) / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function fmtTime(t: number): string {
  return new Date(t).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function fmtDay(t: number): string {
  const d = new Date(t);
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === tomorrow.toDateString()) return "Tomorrow";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

// ——— next sessions strip ———

function NextSessions() {
  const upcoming = useQuery(api.appointments.upcoming);
  const [prepFor, setPrepFor] = useState<{
    appointmentId: Id<"appointments">;
    briefId: Id<"prepBriefs"> | null;
    clientName: string;
  } | null>(null);

  const soon = useMemo(() => (upcoming ?? []).slice(0, 3), [upcoming]);
  if (upcoming === undefined) return null;
  if (soon.length === 0) return null;

  return (
    <section className="mb-7 rise">
      <p className="section-label mb-3">Next sessions</p>
      <div className="space-y-2">
        {soon.map((a) => (
          <div
            key={a._id}
            className="flex items-center justify-between gap-3 border border-border-tertiary bg-paper-card/60 px-4 py-3"
          >
            <div className="min-w-0">
              <p className="text-[15px] text-ink truncate">
                <span className="font-medium">{a.clientName}</span>
                <span className="text-ink-faint"> · {a.episodeTitle}</span>
              </p>
              <p className="text-[12.5px] text-ink-muted">
                {fmtDay(a.scheduledFor)} · {fmtTime(a.scheduledFor)}
              </p>
            </div>
            <button
              onClick={() =>
                setPrepFor({
                  appointmentId: a._id,
                  briefId: a.prepBriefId,
                  clientName: a.clientName,
                })
              }
              className={`shrink-0 h-9 px-3.5 text-[13px] font-medium border ${
                a.hasPrep
                  ? "border-accent-soft bg-accent-soft text-accent-deep"
                  : "border-accent text-accent-deep"
              }`}
            >
              {a.hasPrep ? "Read prep" : "Prep me"}
            </button>
          </div>
        ))}
      </div>
      <PrepSheet state={prepFor} onClose={() => setPrepFor(null)} />
    </section>
  );
}

function PrepSheet({
  state,
  onClose,
}: {
  state: {
    appointmentId: Id<"appointments">;
    briefId: Id<"prepBriefs"> | null;
    clientName: string;
  } | null;
  onClose: () => void;
}) {
  const [briefId, setBriefId] = useState<Id<"prepBriefs"> | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const generate = useAction(api.prep.generateForAppointment);

  const effectiveBriefId = briefId ?? state?.briefId ?? null;
  const brief = useQuery(
    api.appointments.getPrepBrief,
    effectiveBriefId ? { briefId: effectiveBriefId } : "skip"
  );

  const run = async () => {
    if (!state) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await generate({ appointmentId: state.appointmentId });
      setBriefId(res.briefId);
    } catch (err) {
      setError(err instanceof Error ? err.message.replace(/^.*Error:\s*/, "") : "Something went wrong.");
    } finally {
      setGenerating(false);
    }
  };

  const close = () => {
    setBriefId(null);
    setError(null);
    onClose();
  };

  return (
    <Sheet
      open={!!state}
      onClose={close}
      title={state ? `Before ${state.clientName.split(" ")[0]}'s session` : ""}
    >
      {!effectiveBriefId && (
        <div>
          <p className="text-[14px] text-ink-muted leading-relaxed">
            One credit generates a prep brief grounded in this episode's
            history — where you left off, unfinished business, and a
            recommended focus.
          </p>
          <button
            onClick={run}
            disabled={generating}
            className="mt-5 w-full h-12 text-paper font-medium disabled:opacity-60"
            style={{ background: "var(--button-primary-bg)" }}
          >
            {generating ? "Reading the episode…" : "Prep me (1 credit)"}
          </button>
          {error && <p className="mt-3 text-[14px] text-red">{error}</p>}
        </div>
      )}
      {effectiveBriefId && brief === undefined && <SkeletonLines count={5} />}
      {brief && (
        <div className="space-y-5">
          <div className="border-l-2 pl-4" style={{ borderColor: "var(--accent)" }}>
            <p className="section-label mb-1">Recommended focus</p>
            <p className="font-display text-[19px] leading-snug text-ink">
              {brief.recommendedFocus}
            </p>
          </div>
          <PrepRow label="Where they are" value={brief.situationalStatus} />
          <PrepRow label="Unfinished business" value={brief.unfinishedBusiness} />
          <PrepRow label="Action steps so far" value={brief.actionStepIntelligence} />
          <PrepRow label="Core job to be done" value={brief.coreJtbd} />
        </div>
      )}
    </Sheet>
  );
}

function PrepRow({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div>
      <p className="section-label mb-1">{label}</p>
      <p className="text-[14.5px] text-ink-muted leading-relaxed">{value}</p>
    </div>
  );
}

// ——— the approval stack ———

function ReviewSheet({
  item,
  onClose,
  onResolved,
}: {
  item: PendingItem | null;
  onClose: () => void;
  onResolved: (id: Id<"deskItems">) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [initialised, setInitialised] = useState<string | null>(null);
  const [busy, setBusy] = useState<"send" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const approve = useAction(api.deskActions.approveAndSend);
  const decline = useMutation(api.desk.decline);

  // Initialise editable fields when a new item opens.
  if (item && initialised !== item._id) {
    setInitialised(item._id);
    setSubject(item.recap?.draftEmailSubject ?? "");
    setBodyText(htmlToEditableText(item.recap?.draftEmailBody ?? ""));
    setEditing(false);
    setError(null);
    setBusy(null);
  }

  const close = () => {
    setInitialised(null);
    onClose();
  };

  const doApprove = async () => {
    if (!item) return;
    setBusy("send");
    setError(null);
    try {
      // If the practitioner edited, send their plain text (the server wraps
      // it into clean paragraphs); otherwise send the reviewed draft as-is.
      const body = editing || bodyText !== htmlToEditableText(item.recap?.draftEmailBody ?? "")
        ? bodyText
        : item.recap?.draftEmailBody ?? "";
      await approve({ deskItemId: item._id, subject, body });
      onResolved(item._id);
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message.replace(/^.*Error:\s*/, "") : "Something went wrong.");
      setBusy(null);
    }
  };

  const doDecline = async () => {
    if (!item) return;
    setBusy("decline");
    setError(null);
    try {
      await decline({ deskItemId: item._id });
      onResolved(item._id);
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message.replace(/^.*Error:\s*/, "") : "Something went wrong.");
      setBusy(null);
    }
  };

  return (
    <Sheet
      open={!!item}
      onClose={close}
      title={item ? `To ${item.clientName.split(" ")[0]}, after today's session` : ""}
    >
      {item && (
        <div>
          <p className="text-[12.5px] text-ink-faint">
            Nothing reaches {item.clientName.split(" ")[0]} — by email or in
            their journey — until you approve it here.
          </p>

          <div className="mt-4">
            <p className="section-label mb-1.5">Subject</p>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full h-11 px-3.5 bg-paper-card border border-rule text-[15px] text-ink focus:outline-none focus:border-accent"
            />
          </div>

          <div className="mt-4 flex items-center justify-between">
            <p className="section-label">The email</p>
            <button
              onClick={() => setEditing((e) => !e)}
              className="text-[13px] font-medium text-accent-deep underline underline-offset-2"
            >
              {editing ? "Preview" : "Edit"}
            </button>
          </div>

          {editing ? (
            <textarea
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              rows={14}
              className="mt-2 w-full px-4 py-3 bg-paper-card border border-rule text-[15px] leading-relaxed text-ink focus:outline-none focus:border-accent"
            />
          ) : (
            <div
              className="mt-2 border border-border-tertiary bg-paper-card/50 px-4 py-4 text-[15px] leading-relaxed [&_h2]:font-display [&_h2]:text-[17px] [&_h2]:text-accent-deep [&_h2]:mt-4 [&_h2]:mb-1 [&_p]:mb-3 [&_ul]:pl-5 [&_ul]:list-disc [&_li]:mb-1.5 [&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-3 [&_blockquote]:italic"
              dangerouslySetInnerHTML={{
                __html: sanitizeEmailHtml(
                  bodyText !== htmlToEditableText(item.recap?.draftEmailBody ?? "")
                    ? bodyText.split(/\n\s*\n/).map((p) => `<p>${p}</p>`).join("")
                    : item.recap?.draftEmailBody ?? ""
                ),
              }}
            />
          )}

          <div className="mt-5 space-y-2.5">
            <button
              onClick={doApprove}
              disabled={busy !== null || !subject.trim() || !bodyText.trim()}
              className="w-full h-12 text-paper font-medium disabled:opacity-60"
              style={{ background: "var(--button-primary-bg)" }}
            >
              {busy === "send"
                ? "Sending…"
                : `Approve & send to ${item.clientEmail}`}
            </button>
            <button
              onClick={doDecline}
              disabled={busy !== null}
              className="w-full h-11 text-[14px] text-ink-muted underline underline-offset-2 disabled:opacity-60"
            >
              {busy === "decline" ? "Declining…" : "Decline — don't send this"}
            </button>
          </div>
          {error && <p className="mt-3 text-[14px] text-red">{error}</p>}
        </div>
      )}
    </Sheet>
  );
}

export default function DeskPage() {
  const pending = useQuery(api.desk.pending);
  const [openItem, setOpenItem] = useState<PendingItem | null>(null);
  const [clearing, setClearing] = useState<Set<string>>(new Set());

  const visible = pending ?? [];

  return (
    <div>
      <h1 className="font-display text-[34px] leading-tight text-ink rise">
        The desk.
      </h1>

      <div className="mt-5">
        <NextSessions />
      </div>

      <section>
        <p className="section-label mb-3">
          Waiting for your sign-off
          {pending && pending.length > 0 ? ` · ${pending.length}` : ""}
        </p>

        {pending === undefined && <SkeletonLines count={4} />}

        {pending && pending.length === 0 && (
          <EmptyState
            headline="The desk is clear."
            body="When a session recap is ready, its follow-up email lands here for your sign-off before anything reaches the client."
            action={
              <Link
                href="/clients"
                className="inline-flex h-11 items-center px-5 text-paper font-medium"
                style={{ background: "var(--button-primary-bg)" }}
              >
                Open your clients
              </Link>
            }
          />
        )}

        <div className="space-y-3">
          {visible.map((item, idx) => (
            <button
              key={item._id}
              onClick={() => setOpenItem(item)}
              className={`w-full text-left border border-rule bg-paper-card px-4 py-4 shadow-card transition-transform active:scale-[0.99] rise ${
                clearing.has(item._id) ? "slip-away" : ""
              }`}
              style={{ animationDelay: `${idx * 0.06}s` }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15.5px] font-medium text-ink truncate">
                    {item.clientName}
                    {item.episodeTitle && (
                      <span className="font-normal text-ink-faint">
                        {" "}
                        · {item.episodeTitle}
                      </span>
                    )}
                  </p>
                  {item.recap?.transformationDelta && (
                    <p className="mt-1 font-display text-[16.5px] leading-snug text-ink-muted line-clamp-2">
                      {item.recap.transformationDelta}
                    </p>
                  )}
                  <p className="mt-2 text-[12.5px] text-ink-faint truncate">
                    ✉ {item.recap?.draftEmailSubject}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.08em] px-2 py-1 bg-accent-soft text-accent-deep">
                    Review
                  </span>
                  <p className="mt-2 text-[11.5px] text-ink-faint">
                    {timeAgo(item.createdAt)}
                  </p>
                  <div className="mt-1">
                    <SignalDot signal={item.recap?.engagementSignal} />
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      <ReviewSheet
        item={openItem}
        onClose={() => setOpenItem(null)}
        onResolved={(id) => {
          setClearing((s) => new Set(s).add(id));
        }}
      />
    </div>
  );
}
