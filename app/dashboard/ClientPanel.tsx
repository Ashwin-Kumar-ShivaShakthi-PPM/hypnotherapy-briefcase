"use client";

import {
  useState,
  useEffect,
  useRef,
  useMemo,
  ReactNode,
  FormEvent,
} from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Spinner, PrimaryButton, SecondaryButton } from "../ui/primitives";

export type ClientPanelTab =
  | "overview"
  | "clinical"
  | "communications"
  | "settings";

const TABS: { key: ClientPanelTab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "clinical", label: "Clinical" },
  { key: "communications", label: "Communications" },
  { key: "settings", label: "Settings" },
];

function formatDate(t: number | null | undefined): string {
  if (!t) return "—";
  return new Date(t).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(t: number | null | undefined): string {
  if (!t) return "—";
  return new Date(t).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ClientPanel({
  clientId,
  tab,
  onClose,
  onChangeTab,
  onRequestDelete,
  quickActions,
}: {
  clientId: Id<"clients"> | null;
  tab: ClientPanelTab;
  onClose: () => void;
  onChangeTab: (t: ClientPanelTab) => void;
  onRequestDelete: () => void;
  quickActions?: (ctx: {
    clientId: Id<"clients">;
    activeEpisodeId: Id<"episodes"> | null;
    hasLatestRecap: boolean;
    latestRecapId: Id<"sessionRecaps"> | null;
  }) => ReactNode;
}) {
  const data = useQuery(
    api.clients.getClientForPractitioner,
    clientId ? { clientId } : "skip"
  );

  // Esc closes the panel.
  useEffect(() => {
    if (!clientId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [clientId, onClose]);

  return (
    <>
      {/* Subtle backdrop — dismiss on click. */}
      <div
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-ink/15 transition-opacity duration-300 ${
          clientId ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        aria-hidden
      />
      <aside
        className={`fixed right-0 top-0 h-full z-50 bg-paper border-l border-rule shadow-card transition-transform duration-300 ease-out w-full md:w-[55vw] md:max-w-[900px] flex flex-col ${
          clientId ? "translate-x-0" : "translate-x-full"
        }`}
        aria-hidden={!clientId}
        aria-label="Client detail panel"
      >
        {clientId && data === undefined && (
          <div className="flex items-center justify-center h-full">
            <Spinner label="Loading client…" />
          </div>
        )}
        {clientId && data === null && (
          <PanelEmpty
            message="We couldn't load that client."
            onClose={onClose}
          />
        )}
        {clientId && data && (
          <PanelInner
            data={data}
            tab={tab}
            onClose={onClose}
            onChangeTab={onChangeTab}
            onRequestDelete={onRequestDelete}
            quickActions={quickActions}
          />
        )}
      </aside>
    </>
  );
}

function PanelEmpty({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center h-full p-10 text-center">
      <p className="font-display text-[24px] text-ink">{message}</p>
      <button
        onClick={onClose}
        className="mt-6 text-[14px] text-teal hover:text-teal-deep underline underline-offset-4"
      >
        Close
      </button>
    </div>
  );
}

type PanelData = NonNullable<
  ReturnType<typeof useQuery<typeof api.clients.getClientForPractitioner>>
>;

function PanelInner({
  data,
  tab,
  onClose,
  onChangeTab,
  onRequestDelete,
  quickActions,
}: {
  data: PanelData;
  tab: ClientPanelTab;
  onClose: () => void;
  onChangeTab: (t: ClientPanelTab) => void;
  onRequestDelete: () => void;
  quickActions?: (ctx: {
    clientId: Id<"clients">;
    activeEpisodeId: Id<"episodes"> | null;
    hasLatestRecap: boolean;
    latestRecapId: Id<"sessionRecaps"> | null;
  }) => ReactNode;
}) {
  const { client, status, intake, recaps, sessions, upcomingPrep, episodes } =
    data;
  const activeEpisodeId =
    episodes.find((e) => e.status === "active")?._id ??
    episodes[0]?._id ??
    null;
  const latestRecapId = recaps[0]?._id ?? null;

  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const headerMenuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!headerMenuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!headerMenuRef.current?.contains(e.target as Node))
        setHeaderMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [headerMenuOpen]);

  const lastSession = sessions[0];
  const recentActivity = useMemo(
    () => buildActivityTimeline(sessions, recaps, intake),
    [sessions, recaps, intake]
  );

  const [editing, setEditing] = useState(false);

  return (
    <>
      <header className="px-6 sm:px-8 pt-6 pb-4 border-b border-rule shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-[28px] sm:text-[32px] text-ink leading-tight truncate">
              {client.name}
            </h2>
            <div className="mt-2 flex items-center gap-3 flex-wrap">
              <StatusPill status={status} />
              <span className="text-[13px] text-ink-faint truncate">
                {client.email}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close panel"
            className="w-9 h-9 inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-paper-edge"
          >
            <span className="text-[20px] leading-none">✕</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13px]">
          <QuickInfo label="Presenting issue" value={client.presentingIssue} />
          <QuickInfo
            label="Last session"
            value={formatDate(lastSession?.sessionDate ?? null)}
          />
          <QuickInfo
            label="Next session"
            value={formatDate(upcomingPrep?.scheduledFor ?? null)}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {quickActions?.({
            clientId: client._id,
            activeEpisodeId,
            hasLatestRecap: latestRecapId !== null,
            latestRecapId,
          })}
          <SecondaryButton
            onClick={() => setEditing(true)}
            disabled={editing}
          >
            Edit
          </SecondaryButton>
          <div ref={headerMenuRef} className="relative">
            <button
              onClick={() => setHeaderMenuOpen((v) => !v)}
              className="w-10 h-11 inline-flex items-center justify-center border border-rule text-ink-muted hover:border-teal hover:text-ink"
              aria-label="More actions"
            >
              <span className="text-[18px] leading-none">⋯</span>
            </button>
            {headerMenuOpen && (
              <div className="absolute right-0 top-full mt-1 z-30 min-w-[160px] bg-paper border border-rule shadow-card">
                <button
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    setEditing(true);
                  }}
                  className="block w-full text-left px-4 py-2 text-[14px] text-ink hover:bg-teal-soft/60"
                >
                  Edit
                </button>
                <button
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    onRequestDelete();
                  }}
                  className="block w-full text-left px-4 py-2 text-[14px]"
                  style={{ color: "var(--red)" }}
                >
                  Delete
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <nav
        className="px-6 sm:px-8 border-b border-rule shrink-0 flex gap-6 overflow-x-auto"
        role="tablist"
      >
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={active}
              onClick={() => onChangeTab(t.key)}
              className={`py-3 text-[13px] tracking-[0.04em] uppercase font-semibold border-b-2 transition-colors -mb-[1px] ${
                active
                  ? "border-teal text-teal-deep"
                  : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </nav>

      <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6">
        {editing ? (
          <EditClientForm
            clientId={client._id}
            initial={{
              name: client.name,
              email: client.email,
              presentingIssue: client.presentingIssue,
            }}
            onDone={() => setEditing(false)}
          />
        ) : tab === "overview" ? (
          <OverviewTab
            client={client}
            recentActivity={recentActivity}
            episodeCount={episodes.length}
            sessionCount={sessions.length}
            hasIntake={!!intake}
            inviteCode={client.inviteCode}
          />
        ) : tab === "clinical" ? (
          <ClinicalTab
            intake={intake}
            sessions={sessions}
            recaps={recaps}
          />
        ) : tab === "communications" ? (
          <CommunicationsTab
            client={client}
            recaps={recaps}
            inviteCode={client.inviteCode}
          />
        ) : (
          <SettingsTab
            client={client}
            onEdit={() => setEditing(true)}
            onDelete={onRequestDelete}
          />
        )}
      </div>
    </>
  );
}

// --- Tabs --------------------------------------------------------------

function OverviewTab({
  client,
  recentActivity,
  episodeCount,
  sessionCount,
  hasIntake,
  inviteCode,
}: {
  client: PanelData["client"];
  recentActivity: ActivityEvent[];
  episodeCount: number;
  sessionCount: number;
  hasIntake: boolean;
  inviteCode: string;
}) {
  return (
    <div className="space-y-8">
      <section>
        <SectionHeading>Contact</SectionHeading>
        <dl className="text-[14px] grid sm:grid-cols-2 gap-x-8 gap-y-3">
          <DefRow label="Email">{client.email}</DefRow>
          <DefRow label="Invite code">{inviteCode}</DefRow>
          <DefRow label="Sessions">{sessionCount}</DefRow>
          <DefRow label="Episodes">{episodeCount}</DefRow>
          <DefRow label="Intake">
            {hasIntake ? "On file" : "Pending"}
          </DefRow>
          <DefRow label="Created">
            {formatDate(client.createdAt)}
          </DefRow>
        </dl>
      </section>

      <section>
        <SectionHeading>Presenting issue</SectionHeading>
        <p className="text-[15px] text-ink-muted leading-relaxed whitespace-pre-wrap">
          {client.presentingIssue || "—"}
        </p>
      </section>

      <section>
        <SectionHeading>Recent activity</SectionHeading>
        {recentActivity.length === 0 ? (
          <p className="text-[14px] text-ink-faint italic">
            No activity yet.
          </p>
        ) : (
          <ol className="space-y-2 text-[14px]">
            {recentActivity.slice(0, 5).map((a, i) => (
              <li
                key={i}
                className="flex items-baseline gap-3 border-l-2 border-rule pl-3 py-1"
              >
                <span className="text-ink-faint w-[120px] shrink-0 text-[12px]">
                  {formatDate(a.at)}
                </span>
                <span className="text-ink-muted">{a.label}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function ClinicalTab({
  intake,
  sessions,
  recaps,
}: {
  intake: PanelData["intake"];
  sessions: PanelData["sessions"];
  recaps: PanelData["recaps"];
}) {
  const recapBySession = useMemo(() => {
    const m = new Map<Id<"sessions">, PanelData["recaps"][number]>();
    for (const r of recaps) m.set(r.sessionId, r);
    return m;
  }, [recaps]);

  const allActionItems = useMemo(() => {
    const flat: {
      session: number;
      action: string;
      when: string;
      why: string;
    }[] = [];
    for (const r of recaps) {
      for (const a of r.actionItems) {
        flat.push({
          session: 0,
          action: a.action,
          when: a.when,
          why: a.why,
        });
      }
    }
    return flat;
  }, [recaps]);

  return (
    <div className="space-y-8">
      <section>
        <SectionHeading>Intake form</SectionHeading>
        {intake ? (
          <dl className="text-[14px] space-y-3">
            <DefRow label="What brings you">
              <span className="whitespace-pre-wrap">{intake.whatBringsYou}</span>
            </DefRow>
            <DefRow label="Success outcome">
              <span className="whitespace-pre-wrap">
                {intake.successOutcome}
              </span>
            </DefRow>
            <DefRow label="Previous therapy">
              {intake.previousTherapy ? "Yes" : "No"}
              {intake.previousTherapy && intake.previousTherapyDescription && (
                <span className="block text-ink-faint italic mt-1">
                  {intake.previousTherapyDescription}
                </span>
              )}
            </DefRow>
            <DefRow label="Stress level">{intake.stressLevel} / 10</DefRow>
            {intake.additionalContext && (
              <DefRow label="Additional context">
                <span className="whitespace-pre-wrap">
                  {intake.additionalContext}
                </span>
              </DefRow>
            )}
            {intake.aiSummary && (
              <DefRow label="AI summary">
                <span className="whitespace-pre-wrap italic">
                  {intake.aiSummary}
                </span>
              </DefRow>
            )}
            <DefRow label="Submitted">
              {formatDateTime(intake.completedAt)}
            </DefRow>
          </dl>
        ) : (
          <p className="text-[14px] text-ink-faint italic">
            No intake on file.
          </p>
        )}
      </section>

      <section>
        <SectionHeading>Sessions ({sessions.length})</SectionHeading>
        {sessions.length === 0 ? (
          <p className="text-[14px] text-ink-faint italic">No sessions yet.</p>
        ) : (
          <div className="space-y-3">
            {sessions.map((s) => (
              <details
                key={s._id}
                className="border border-rule p-3 group"
              >
                <summary className="cursor-pointer flex items-center justify-between gap-3 text-[14px] text-ink list-none">
                  <span>
                    Session {s.sessionNumber} ·{" "}
                    {formatDate(s.sessionDate)}
                  </span>
                  <span className="text-[12px] text-ink-faint group-open:hidden">
                    Expand
                  </span>
                  <span className="text-[12px] text-ink-faint hidden group-open:inline">
                    Collapse
                  </span>
                </summary>
                <div className="mt-3 space-y-3 text-[13px] text-ink-muted">
                  {(() => {
                    const r = recapBySession.get(s._id);
                    if (!r)
                      return (
                        <p className="italic text-ink-faint">
                          No recap generated for this session.
                        </p>
                      );
                    return (
                      <>
                        {r.transformationDelta && (
                          <p>
                            <strong className="text-ink">Delta:</strong>{" "}
                            {r.transformationDelta}
                          </p>
                        )}
                        {r.nextFocus && (
                          <p>
                            <strong className="text-ink">Next focus:</strong>{" "}
                            {r.nextFocus}
                          </p>
                        )}
                        {r.actionItems.length > 0 && (
                          <div>
                            <p className="text-ink font-medium">Action items</p>
                            <ul className="mt-1 list-disc pl-5 space-y-1">
                              {r.actionItems.map((a, i) => (
                                <li key={i}>
                                  {a.action}{" "}
                                  <span className="text-ink-faint">
                                    — {a.when}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </details>
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionHeading>
          Action items / follow-ups ({allActionItems.length})
        </SectionHeading>
        {allActionItems.length === 0 ? (
          <p className="text-[14px] text-ink-faint italic">
            No action items yet.
          </p>
        ) : (
          <ul className="space-y-2 text-[14px]">
            {allActionItems.map((a, i) => (
              <li key={i} className="flex items-start gap-3">
                <span
                  aria-label="status"
                  className="mt-1 inline-block w-3 h-3 border border-rule shrink-0"
                />
                <div className="text-ink-muted">
                  <span className="text-ink">{a.action}</span>{" "}
                  <span className="text-ink-faint">
                    — {a.when} · {a.why}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[12px] text-ink-faint italic">
          Read-only — completion tracking lands in a future build.
        </p>
      </section>
    </div>
  );
}

function CommunicationsTab({
  client,
  recaps,
  inviteCode,
}: {
  client: PanelData["client"];
  recaps: PanelData["recaps"];
  inviteCode: string;
}) {
  const sentRecaps = recaps.filter((r) => r.emailSent);
  const failed = recaps.filter((r) => r.emailStatus === "failed");
  return (
    <div className="space-y-8">
      <section>
        <SectionHeading>Welcome email</SectionHeading>
        <p className="text-[14px] text-ink-muted">
          Status:{" "}
          <strong className="text-ink">
            {client.welcomeEmailStatus ?? "not sent"}
          </strong>
          {client.welcomeEmailSentAt && (
            <> · sent {formatDateTime(client.welcomeEmailSentAt)}</>
          )}
        </p>
        {client.welcomeEmailError && (
          <p className="text-[13px] mt-2" style={{ color: "var(--red)" }}>
            Last error: {client.welcomeEmailError}
          </p>
        )}
      </section>

      <section>
        <SectionHeading>
          Recap emails ({sentRecaps.length} sent
          {failed.length > 0 && `, ${failed.length} failed`})
        </SectionHeading>
        {recaps.length === 0 ? (
          <p className="text-[14px] text-ink-faint italic">
            No recap emails yet.
          </p>
        ) : (
          <ul className="space-y-3 text-[14px]">
            {recaps.map((r) => (
              <li key={r._id} className="border border-rule p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-ink truncate">
                    {r.draftEmailSubject || "(no subject)"}
                  </span>
                  <span className="text-[12px] text-ink-faint shrink-0">
                    {r.emailSent
                      ? `sent ${formatDateTime(r.emailSentAt)}`
                      : r.emailStatus === "failed"
                        ? "failed"
                        : "draft"}
                  </span>
                </div>
                {r.emailError && (
                  <p
                    className="text-[12px] mt-1"
                    style={{ color: "var(--red)" }}
                  >
                    {r.emailError}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[12px] text-ink-faint italic">
          Open tracking and inbound replies aren&apos;t wired yet.
        </p>
      </section>

      <section>
        <SectionHeading>Client portal</SectionHeading>
        <p className="text-[14px] text-ink-muted">
          Invite code: <code className="text-ink">{inviteCode}</code>
        </p>
      </section>
    </div>
  );
}

function SettingsTab({
  client,
  onEdit,
  onDelete,
}: {
  client: PanelData["client"];
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="space-y-8">
      <section>
        <SectionHeading>Profile</SectionHeading>
        <p className="text-[14px] text-ink-muted">
          Edit name, email, or presenting issue.
        </p>
        <div className="mt-3">
          <SecondaryButton onClick={onEdit}>Edit profile</SecondaryButton>
        </div>
      </section>

      <section>
        <SectionHeading>Danger zone</SectionHeading>
        <p className="text-[14px] text-ink-muted leading-relaxed">
          Permanently delete <strong>{client.name}</strong> and every record
          tied to them — intake forms, sessions, recaps, prep briefs, action
          items, communications, and portal access.
        </p>
        <div className="mt-3">
          <button
            onClick={onDelete}
            className="inline-flex items-center justify-center px-7 py-[14px] rounded-none font-medium tracking-wide text-paper hover:opacity-90 transition-opacity"
            style={{ background: "var(--red)" }}
          >
            Delete client
          </button>
        </div>
      </section>
    </div>
  );
}

// --- Edit form -----------------------------------------------------------

function EditClientForm({
  clientId,
  initial,
  onDone,
}: {
  clientId: Id<"clients">;
  initial: { name: string; email: string; presentingIssue: string };
  onDone: () => void;
}) {
  const update = useMutation(api.clients.updateClient);
  const [name, setName] = useState(initial.name);
  const [email, setEmail] = useState(initial.email);
  const [presentingIssue, setPresentingIssue] = useState(
    initial.presentingIssue
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await update({ clientId, name, email, presentingIssue });
      onDone();
    } catch (err) {
      const m =
        err instanceof Error
          ? err.message.replace(/^.*Error:\s*/, "")
          : "Couldn't save.";
      setError(m);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-5 max-w-lg">
      <SectionHeading>Edit client</SectionHeading>
      <label className="block">
        <span className="block text-[11px] tracking-[0.12em] uppercase font-semibold text-ink-muted mb-2">
          Name
        </span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="w-full h-12 px-4 bg-paper-card border border-rule text-[15px] text-ink focus:outline-none focus:border-teal"
        />
      </label>
      <label className="block">
        <span className="block text-[11px] tracking-[0.12em] uppercase font-semibold text-ink-muted mb-2">
          Email
        </span>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          required
          className="w-full h-12 px-4 bg-paper-card border border-rule text-[15px] text-ink focus:outline-none focus:border-teal"
        />
      </label>
      <label className="block">
        <span className="block text-[11px] tracking-[0.12em] uppercase font-semibold text-ink-muted mb-2">
          Presenting issue
        </span>
        <textarea
          value={presentingIssue}
          onChange={(e) => setPresentingIssue(e.target.value)}
          rows={4}
          className="w-full px-4 py-3 bg-paper-card border border-rule text-[15px] text-ink focus:outline-none focus:border-teal leading-relaxed"
        />
      </label>
      {error && (
        <p className="text-[14px]" style={{ color: "var(--red)" }}>
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <PrimaryButton type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </PrimaryButton>
        <SecondaryButton onClick={onDone} disabled={busy}>
          Cancel
        </SecondaryButton>
      </div>
    </form>
  );
}

// --- Misc small helpers --------------------------------------------------

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-[11px] tracking-[0.16em] uppercase font-semibold text-ink-muted mb-3">
      {children}
    </h3>
  );
}

function DefRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[11px] tracking-[0.12em] uppercase font-semibold text-ink-faint">
        {label}
      </dt>
      <dd className="text-ink-muted">{children}</dd>
    </div>
  );
}

function StatusPill({ status }: { status: "active" | "inactive" }) {
  return status === "active" ? (
    <span className="inline-block px-2 py-[2px] border border-teal bg-teal-soft/50 text-teal-deep text-[11px] tracking-[0.12em] font-semibold uppercase">
      Active
    </span>
  ) : (
    <span className="inline-block px-2 py-[2px] border border-rule text-ink-muted text-[11px] tracking-[0.12em] font-semibold uppercase">
      Inactive
    </span>
  );
}

function QuickInfo({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] tracking-[0.12em] uppercase font-semibold text-ink-faint">
        {label}
      </p>
      <p className="mt-1 text-ink-muted truncate" title={value}>
        {value || "—"}
      </p>
    </div>
  );
}

type ActivityEvent = { at: number; label: string };

function buildActivityTimeline(
  sessions: PanelData["sessions"],
  recaps: PanelData["recaps"],
  intake: PanelData["intake"]
): ActivityEvent[] {
  const events: ActivityEvent[] = [];
  for (const s of sessions) {
    events.push({
      at: s.sessionDate,
      label: `Session ${s.sessionNumber} held`,
    });
  }
  for (const r of recaps) {
    if (r.emailSent && r.emailSentAt) {
      events.push({
        at: r.emailSentAt,
        label: `Recap email sent`,
      });
    }
  }
  if (intake) {
    events.push({
      at: intake.completedAt,
      label: "Intake submitted",
    });
  }
  events.sort((a, b) => b.at - a.at);
  return events;
}
