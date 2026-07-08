"use client";

// The client journey, practitioner projection: episodes as vertical arcs
// down the page — intake at the top of each arc, sessions as ledger entries,
// transformation deltas pulled out in serif like margin notes, next focus at
// the foot. Everything clinical lives here; nothing here is client-visible.

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useAction } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import {
  Sheet,
  SkeletonLines,
  SignalDot,
  TextField,
  TextareaField,
} from "../../../ui/primitives";
import {
  extractTextFromFile,
  formatBytes,
} from "../../../../lib/extractFileText";

type Journey = NonNullable<FunctionReturnType<typeof api.journey.forPractitioner>>;
type EpisodeArc = Journey["episodes"][number];

function fmtDate(t: number | null | undefined): string {
  if (!t) return "—";
  return new Date(t).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function fmtDateTime(t: number): string {
  return new Date(t).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// ——— add-session sheet (transcript → recap → desk) ———

function AddSessionSheet({
  open,
  onClose,
  clientId,
  episodes,
}: {
  open: boolean;
  onClose: () => void;
  clientId: Id<"clients">;
  episodes: EpisodeArc[];
}) {
  const router = useRouter();
  const process = useAction(api.sessions.processTranscript);
  const activeEpisodes = episodes.filter((e) => e.status === "active");
  const [episodeId, setEpisodeId] = useState<string>("");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveEpisode = episodeId || activeEpisodes[0]?._id || episodes[0]?._id || "";

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setExtracting(true);
    setError(null);
    setFileName(`${file.name} (${formatBytes(file.size)})`);
    const outcome = await extractTextFromFile(file);
    setExtracting(false);
    if (outcome.ok) setText(outcome.text);
    else {
      setFileName(null);
      setError(outcome.error);
    }
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await process({
        clientId,
        episodeId: (effectiveEpisode || undefined) as Id<"episodes"> | undefined,
        transcriptText: text,
        sessionDate: Date.now(),
      });
      close();
      router.push("/desk");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message.replace(/^.*Error:\s*/, "")
          : "Something went wrong."
      );
      setBusy(false);
    }
  };

  const close = () => {
    setText("");
    setFileName(null);
    setError(null);
    setBusy(false);
    onClose();
  };

  return (
    <Sheet open={open} onClose={close} title="After the session">
      <p className="text-[14px] text-ink-muted leading-relaxed">
        Add the transcript or your session notes. One credit turns them into a
        recap, a follow-up email draft, and the next-session focus — the draft
        waits on your desk before anything reaches the client.
      </p>

      {episodes.length > 1 && (
        <div className="mt-4">
          <p className="section-label mb-1.5">Episode</p>
          <select
            value={effectiveEpisode}
            onChange={(e) => setEpisodeId(e.target.value)}
            className="w-full h-11 px-3 bg-paper-card border border-rule text-[15px] text-ink focus:outline-none focus:border-accent"
          >
            {episodes.map((ep) => (
              <option key={ep._id} value={ep._id}>
                {ep.episodeTitle}
                {ep.status === "closed" ? " (closed)" : ""}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="mt-4">
        <label
          className="flex items-center justify-center gap-2 h-12 border border-dashed border-rule text-[14px] text-ink-muted cursor-pointer active:bg-paper-card"
          aria-label="Upload a transcript file"
        >
          <input
            type="file"
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="hidden"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          {extracting
            ? "Reading the file…"
            : fileName
              ? `✓ ${fileName}`
              : "Upload .txt, .pdf or .docx — or paste below"}
        </label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          placeholder="Paste the transcript or type your session notes…"
          className="mt-3 w-full px-4 py-3 bg-paper-card border border-rule text-[15px] leading-relaxed text-ink placeholder:text-ink-faint focus:outline-none focus:border-accent"
        />
      </div>

      <button
        onClick={submit}
        disabled={busy || extracting || text.trim().length < 40}
        className="mt-4 w-full h-12 text-paper font-medium disabled:opacity-60"
        style={{ background: "var(--button-primary-bg)" }}
      >
        {busy ? "Writing the recap…" : "Generate recap (1 credit)"}
      </button>
      {text.trim().length > 0 && text.trim().length < 40 && (
        <p className="mt-2 text-[12.5px] text-ink-faint">
          A little more detail helps — even a paragraph of notes is enough.
        </p>
      )}
      {error && <p className="mt-3 text-[14px] text-red">{error}</p>}
    </Sheet>
  );
}

// ——— schedule sheet ———

function ScheduleSheet({
  open,
  onClose,
  clientId,
  episodes,
}: {
  open: boolean;
  onClose: () => void;
  clientId: Id<"clients">;
  episodes: EpisodeArc[];
}) {
  const schedule = useMutation(api.appointments.schedule);
  const activeEpisodes = episodes.filter((e) => e.status === "active");
  const [episodeId, setEpisodeId] = useState<string>("");
  const [when, setWhen] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveEpisode = episodeId || activeEpisodes[0]?._id || "";

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await schedule({
        clientId,
        episodeId: effectiveEpisode as Id<"episodes">,
        scheduledFor: new Date(when).getTime(),
      });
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
    <Sheet open={open} onClose={onClose} title="Schedule the next session">
      {activeEpisodes.length === 0 ? (
        <p className="text-[14px] text-ink-muted">
          Open an episode first — sessions are always scheduled within one.
        </p>
      ) : (
        <div className="space-y-4">
          {activeEpisodes.length > 1 && (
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
            disabled={busy || !when}
            className="w-full h-12 text-paper font-medium disabled:opacity-60"
            style={{ background: "var(--button-primary-bg)" }}
          >
            {busy ? "Scheduling…" : "Add to calendar"}
          </button>
          <p className="text-[12.5px] text-ink-faint leading-relaxed">
            Nothing is emailed to the client — this goes on your calendar, and
            you can generate a prep brief from the desk before the session.
          </p>
          {error && <p className="text-[14px] text-red">{error}</p>}
        </div>
      )}
    </Sheet>
  );
}

// ——— new episode sheet ———

function NewEpisodeSheet({
  open,
  onClose,
  clientId,
}: {
  open: boolean;
  onClose: () => void;
  clientId: Id<"clients">;
}) {
  const create = useMutation(api.episodes.createEpisode);
  const [title, setTitle] = useState("");
  const [issue, setIssue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await create({ clientId, episodeTitle: title, presentingIssue: issue });
      setTitle("");
      setIssue("");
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
    <Sheet open={open} onClose={onClose} title="Open a new episode">
      <div className="space-y-4">
        <TextField
          id="ep-title"
          label="What are you working on?"
          required
          value={title}
          onChange={setTitle}
          placeholder="e.g. Public speaking confidence"
          disabled={busy}
        />
        <TextareaField
          id="ep-issue"
          label="Presenting issue, in a line"
          required
          value={issue}
          onChange={setIssue}
          rows={2}
          disabled={busy}
        />
        <button
          onClick={submit}
          disabled={busy || !title.trim() || !issue.trim()}
          className="w-full h-12 text-paper font-medium disabled:opacity-60"
          style={{ background: "var(--button-primary-bg)" }}
        >
          {busy ? "Opening…" : "Open episode"}
        </button>
        {error && <p className="text-[14px] text-red">{error}</p>}
      </div>
    </Sheet>
  );
}

// ——— delete client (kept from the security-reviewed cascade) ———

function DeleteClientBlock({
  clientId,
  clientName,
}: {
  clientId: Id<"clients">;
  clientName: string;
}) {
  const router = useRouter();
  const del = useMutation(api.clients.deleteClientCascade);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="mt-14 pt-6 border-t border-border-tertiary">
      <button
        onClick={() => setConfirming(true)}
        className="text-[13px] text-red underline underline-offset-2"
      >
        Delete client permanently
      </button>
      <Sheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`Delete ${clientName}?`}
      >
        <p className="text-[14.5px] text-ink-muted leading-relaxed">
          This permanently removes all their sessions, recaps, intake forms,
          episodes, appointments and desk items — and their portal login if
          they claimed one. <strong className="text-ink">This cannot be undone.</strong>
        </p>
        <div className="mt-5 space-y-2.5">
          <button
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await del({ clientId });
                router.replace("/clients");
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message.replace(/^.*Error:\s*/, "")
                    : "We couldn't delete this client right now. Their data is safe — please try again."
                );
                setBusy(false);
              }
            }}
            disabled={busy}
            className="w-full h-12 font-medium text-white disabled:opacity-60"
            style={{ background: "var(--red)" }}
          >
            {busy ? "Deleting…" : "Delete permanently"}
          </button>
          <button
            onClick={() => setConfirming(false)}
            disabled={busy}
            className="w-full h-11 text-[14px] text-ink-muted underline underline-offset-2"
          >
            Cancel
          </button>
        </div>
        {error && <p className="mt-3 text-[14px] text-red">{error}</p>}
      </Sheet>
    </div>
  );
}

// ——— the arc ———

function IntakeBlock({ intake }: { intake: EpisodeArc["intake"] }) {
  const [openDetail, setOpenDetail] = useState(false);
  if (!intake) return null;
  return (
    <div className="border border-border-tertiary bg-paper-card/50 px-4 py-3.5">
      <p className="section-label mb-1">Intake · {fmtDate(intake.completedAt)}</p>
      {intake.aiSummary ? (
        <p className="text-[14.5px] text-ink-muted leading-relaxed">
          {intake.aiSummary}
        </p>
      ) : (
        <p className="text-[14.5px] text-ink-muted italic">
          Intake received — no summary available.
        </p>
      )}
      <button
        onClick={() => setOpenDetail((v) => !v)}
        className="mt-2 text-[13px] font-medium text-accent-deep underline underline-offset-2"
      >
        {openDetail ? "Hide their words" : "Read their own words"}
      </button>
      {openDetail && (
        <dl className="mt-3 space-y-3 text-[14px]">
          <div>
            <dt className="section-label mb-0.5">What brings them</dt>
            <dd className="text-ink-muted whitespace-pre-wrap">{intake.whatBringsYou}</dd>
          </div>
          <div>
            <dt className="section-label mb-0.5">Success looks like</dt>
            <dd className="text-ink-muted whitespace-pre-wrap">{intake.successOutcome}</dd>
          </div>
          <div>
            <dt className="section-label mb-0.5">Stress then</dt>
            <dd className="text-ink-muted">{intake.stressLevel}/10</dd>
          </div>
          {intake.additionalContext && (
            <div>
              <dt className="section-label mb-0.5">Also</dt>
              <dd className="text-ink-muted whitespace-pre-wrap">{intake.additionalContext}</dd>
            </div>
          )}
        </dl>
      )}
    </div>
  );
}

function SessionEntry({
  session,
}: {
  session: EpisodeArc["sessions"][number];
}) {
  const [openActions, setOpenActions] = useState(false);
  const r = session.recap;
  return (
    <li className="relative pl-6 pb-7 last:pb-1">
      <span
        aria-hidden
        className="absolute left-0 top-[7px] h-[9px] w-[9px] rounded-full border-2 bg-paper"
        style={{ borderColor: "var(--accent)" }}
      />
      <span
        aria-hidden
        className="absolute left-[3.5px] top-[18px] bottom-0 w-px"
        style={{ background: "var(--rule)" }}
      />
      <p className="text-[12px] text-ink-faint">
        Session {session.sessionNumber} · {fmtDate(session.sessionDate)}
      </p>
      {r ? (
        <>
          <p className="mt-1.5 font-display text-[18px] leading-snug text-ink">
            {r.transformationDelta || r.okrObjective}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <SignalDot signal={r.engagementSignal} />
            {r.deskStatus === "pending" && (
              <Link
                href="/desk"
                className="text-[12px] font-semibold uppercase tracking-[0.08em] px-1.5 py-0.5 bg-amber-soft text-amber"
              >
                Awaiting your sign-off
              </Link>
            )}
            {r.deskStatus === "declined" && (
              <span className="text-[12px] text-ink-faint">
                Follow-up declined
              </span>
            )}
            {r.deskStatus === "approved" && (
              <span className="text-[12px] text-ink-faint">
                Shared with client
              </span>
            )}
          </div>
          {r.practitionerNote && (
            <p className="mt-2 text-[13.5px] text-ink-muted leading-relaxed border-l-2 border-border-tertiary pl-3 italic">
              {r.practitionerNote}
            </p>
          )}
          {r.actionItems.length > 0 && (
            <>
              <button
                onClick={() => setOpenActions((v) => !v)}
                className="mt-2 text-[13px] font-medium text-accent-deep underline underline-offset-2"
              >
                {openActions
                  ? "Hide actions"
                  : `${r.actionItems.length} action${r.actionItems.length === 1 ? "" : "s"} between sessions`}
              </button>
              {openActions && (
                <ol className="mt-2 space-y-1.5">
                  {r.actionItems.map((a) => (
                    <li key={a.step} className="text-[13.5px] text-ink-muted">
                      <span className="text-accent-deep font-medium">{a.step}.</span>{" "}
                      {a.action}
                      <span className="text-ink-faint"> — {a.when}</span>
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </>
      ) : (
        <p className="mt-1 text-[14px] text-ink-faint italic">
          Session held — no recap generated.
        </p>
      )}
    </li>
  );
}

function EpisodeArcBlock({
  arc,
  index,
}: {
  arc: EpisodeArc;
  index: number;
}) {
  const [collapsed, setCollapsed] = useState(arc.status === "closed");
  return (
    <section
      className={`rise border border-rule bg-paper px-4 sm:px-6 py-5 shadow-card ${
        arc.status === "closed" ? "opacity-80" : ""
      }`}
      style={{ animationDelay: `${index * 0.08}s` }}
    >
      <button
        onClick={() => setCollapsed((v) => !v)}
        className="w-full text-left"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="section-label mb-1">
              Episode · {arc.status === "active" ? "active" : `closed ${fmtDate(arc.closedAt)}`}
            </p>
            <h2 className="font-display text-[24px] leading-tight text-ink">
              {arc.episodeTitle}
            </h2>
            <p className="mt-0.5 text-[13.5px] text-ink-faint">
              {arc.presentingIssue} · since {fmtDate(arc.createdAt)}
            </p>
          </div>
          <span className="text-ink-faint text-[18px] leading-none mt-1">
            {collapsed ? "+" : "–"}
          </span>
        </div>
      </button>

      {!collapsed && (
        <div className="mt-4 space-y-4">
          <IntakeBlock intake={arc.intake} />

          {arc.sessions.length > 0 ? (
            <ol className="mt-2 ruled pt-1">
              {arc.sessions.map((s) => (
                <SessionEntry key={s._id} session={s} />
              ))}
            </ol>
          ) : (
            <p className="text-[14px] text-ink-faint italic px-1">
              No sessions in this episode yet.
            </p>
          )}

          {arc.nextFocus && (
            <div
              className="border-l-2 pl-4 py-1"
              style={{ borderColor: "var(--accent)" }}
            >
              <p className="section-label mb-0.5">Next session's focus</p>
              <p className="font-display text-[17px] leading-snug text-ink">
                {arc.nextFocus}
              </p>
            </div>
          )}

          {arc.nextAppointment && (
            <p className="text-[13.5px] text-ink-muted">
              Next session: {fmtDateTime(arc.nextAppointment.scheduledFor)}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

// ——— page ———

export default function ClientJourneyPage({
  params,
}: {
  params: Promise<{ clientId: string }>;
}) {
  const { clientId } = use(params);
  const journey = useQuery(api.journey.forPractitioner, {
    clientId: clientId as Id<"clients">,
  });
  const [sheet, setSheet] = useState<
    "session" | "schedule" | "episode" | null
  >(null);

  if (journey === undefined) {
    return (
      <div>
        <SkeletonLines count={2} />
        <div className="mt-6">
          <SkeletonLines count={6} />
        </div>
      </div>
    );
  }

  if (journey === null) {
    return (
      <div className="pt-10 text-center">
        <p className="font-display text-[24px] text-ink">
          We couldn't find that client.
        </p>
        <Link
          href="/clients"
          className="mt-3 inline-block text-[14px] text-accent-deep underline underline-offset-2"
        >
          Back to clients
        </Link>
      </div>
    );
  }

  const { client, episodes } = journey;

  return (
    <div>
      <Link
        href="/clients"
        className="text-[13px] text-ink-faint underline underline-offset-2"
      >
        ← Clients
      </Link>
      <div className="mt-2 flex items-start justify-between gap-3 rise">
        <div>
          <h1 className="font-display text-[32px] leading-tight text-ink">
            {client.name}
          </h1>
          <p className="mt-0.5 text-[13px] text-ink-faint">
            {client.email} · invite code{" "}
            <span className="font-medium text-ink-muted tracking-[0.1em]">
              {client.inviteCode}
            </span>
          </p>
        </div>
      </div>

      {/* action row */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        <button
          onClick={() => setSheet("session")}
          className="h-11 text-[13.5px] font-medium text-paper"
          style={{ background: "var(--button-primary-bg)" }}
        >
          + Session
        </button>
        <button
          onClick={() => setSheet("schedule")}
          className="h-11 text-[13.5px] font-medium border border-accent text-accent-deep"
        >
          Schedule
        </button>
        <button
          onClick={() => setSheet("episode")}
          className="h-11 text-[13.5px] font-medium border border-rule text-ink-muted"
        >
          New episode
        </button>
      </div>

      <div className="mt-6 space-y-5">
        {episodes.map((arc, i) => (
          <EpisodeArcBlock key={arc._id} arc={arc} index={i} />
        ))}
      </div>

      <DeleteClientBlock clientId={client._id} clientName={client.name} />

      <AddSessionSheet
        open={sheet === "session"}
        onClose={() => setSheet(null)}
        clientId={client._id}
        episodes={episodes}
      />
      <ScheduleSheet
        open={sheet === "schedule"}
        onClose={() => setSheet(null)}
        clientId={client._id}
        episodes={episodes}
      />
      <NewEpisodeSheet
        open={sheet === "episode"}
        onClose={() => setSheet(null)}
        clientId={client._id}
      />
    </div>
  );
}
