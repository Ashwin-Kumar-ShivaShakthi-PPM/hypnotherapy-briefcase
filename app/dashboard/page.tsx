"use client";

import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { AddClientModal } from "./AddClientModal";
import { UploadTranscriptModal } from "./UploadTranscriptModal";
import { ScheduleSessionModal } from "./ScheduleSessionModal";
import { ViewIntakeModal } from "./ViewIntakeModal";
import { RecapReviewModal } from "./RecapReviewModal";
import { AnalyticsSection } from "./AnalyticsSection";
import { ClientsTable } from "./ClientsTable";
import { ClientPanel, type ClientPanelTab } from "./ClientPanel";
import { PrimaryButton, SecondaryButton, Spinner } from "../ui/primitives";

const PANEL_TABS: ClientPanelTab[] = [
  "overview",
  "clinical",
  "communications",
  "settings",
];

function isPanelTab(s: string | null | undefined): s is ClientPanelTab {
  return !!s && (PANEL_TABS as string[]).includes(s);
}

export default function DashboardPage() {
  const me = useQuery(api.users.me);
  const clients = useQuery(api.clients.listForPractitioner);
  const deleteClient = useMutation(api.clients.deleteClientCascade);
  const router = useRouter();
  const searchParams = useSearchParams();

  // URL-driven panel state ------------------------------------------------
  const urlClientId = searchParams.get("client");
  const urlTabRaw = searchParams.get("tab");
  const selectedClientId = (urlClientId as Id<"clients"> | null) ?? null;
  const selectedTab: ClientPanelTab = isPanelTab(urlTabRaw)
    ? urlTabRaw
    : "overview";

  const setPanel = useCallback(
    (clientId: Id<"clients"> | null, tab: ClientPanelTab = "overview") => {
      const sp = new URLSearchParams(searchParams.toString());
      if (clientId) {
        sp.set("client", clientId);
        sp.set("tab", tab);
      } else {
        sp.delete("client");
        sp.delete("tab");
      }
      const qs = sp.toString();
      router.replace(qs ? `?${qs}` : "?", { scroll: false });
    },
    [router, searchParams]
  );

  const closePanel = useCallback(() => setPanel(null), [setPanel]);
  const openPanel = useCallback(
    (id: Id<"clients">) => setPanel(id, selectedTab),
    [setPanel, selectedTab]
  );
  const switchTab = useCallback(
    (t: ClientPanelTab) => {
      if (selectedClientId) setPanel(selectedClientId, t);
    },
    [setPanel, selectedClientId]
  );

  // Modals ----------------------------------------------------------------
  const [addOpen, setAddOpen] = useState(false);
  const [uploadFor, setUploadFor] = useState<{
    clientId: Id<"clients">;
    episodeId: Id<"episodes">;
    name: string;
  } | null>(null);
  const [scheduleFor, setScheduleFor] = useState<{
    clientId: Id<"clients">;
    episodeId: Id<"episodes">;
    name: string;
  } | null>(null);
  const [intakeFor, setIntakeFor] = useState<{
    episodeId: Id<"episodes">;
    name: string;
    inviteCode: string;
  } | null>(null);
  const [openRecap, setOpenRecap] = useState<Id<"sessionRecaps"> | null>(null);
  const [editClientFor, setEditClientFor] = useState<Id<"clients"> | null>(
    null
  );

  // Delete dialog ---------------------------------------------------------
  const [pendingDelete, setPendingDelete] = useState<{
    clientId: Id<"clients">;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const requestDeleteFromRow = useCallback(
    (clientId: Id<"clients">) => {
      const c = clients?.find((x) => x._id === clientId);
      if (!c) return;
      setPendingDelete({ clientId, name: c.name });
    },
    [clients]
  );
  const requestDeleteFromPanel = useCallback(() => {
    if (!selectedClientId || !clients) return;
    const c = clients.find((x) => x._id === selectedClientId);
    if (!c) return;
    setPendingDelete({ clientId: c._id, name: c.name });
  }, [selectedClientId, clients]);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteClient({ clientId: pendingDelete.clientId });
      // If the panel was open on this client, close it.
      if (selectedClientId === pendingDelete.clientId) {
        closePanel();
      }
      setPendingDelete(null);
    } catch (err) {
      const m =
        err instanceof Error
          ? err.message.replace(/^.*Error:\s*/, "")
          : "Couldn't delete the client.";
      setDeleteError(m);
    } finally {
      setDeleting(false);
    }
  };

  // Edit-client triggered from row Actions menu — opens the panel pre-selected
  // on the Settings tab where the inline edit form lives. We also signal the
  // panel to start in editing mode via tab=settings.
  const requestEditFromRow = useCallback(
    (clientId: Id<"clients">) => {
      setPanel(clientId, "settings");
    },
    [setPanel]
  );

  const practitionerName =
    me?.role === "practitioner" ? me.practitioner.name.split(" ")[0] : null;

  // Render ----------------------------------------------------------------
  return (
    <div className="mx-auto w-full max-w-[1200px] px-6 sm:px-10 py-10 sm:py-14">
      <header className="flex flex-wrap items-end justify-between gap-5 mb-10">
        <div>
          <p className="text-[12px] tracking-[0.2em] uppercase text-teal">
            Your practice
          </p>
          <h1 className="mt-3 font-display text-[40px] sm:text-[52px] leading-[1.05] text-ink">
            {practitionerName
              ? `Welcome back, ${practitionerName}.`
              : "Welcome back."}
          </h1>
          <p className="mt-3 text-ink-muted text-[15px] max-w-[560px] leading-relaxed">
            Every client, every session, held in one quiet place. Your data is
            private and encrypted.
          </p>
        </div>
        <PrimaryButton onClick={() => setAddOpen(true)}>
          + Add a client
        </PrimaryButton>
      </header>

      <AnalyticsSection />

      {clients === undefined && (
        <div className="py-16 flex justify-center">
          <Spinner label="Loading your clients…" />
        </div>
      )}

      {clients && clients.length === 0 && (
        <div className="border border-rule p-10 text-center">
          <p className="font-display text-[28px] text-ink">
            Your Briefcase is ready.
          </p>
          <p className="mt-3 text-ink-muted max-w-[440px] mx-auto leading-relaxed">
            Add your first client to begin. We&apos;ll generate a unique invite
            code and email them their intake link.
          </p>
          <div className="mt-6 inline-block">
            <PrimaryButton onClick={() => setAddOpen(true)}>
              Add your first client
            </PrimaryButton>
          </div>
        </div>
      )}

      {clients && clients.length > 0 && (
        <ClientsTable
          clients={clients}
          onRowClick={(id) => openPanel(id)}
          onEditClient={requestEditFromRow}
          onDeleteClient={requestDeleteFromRow}
        />
      )}

      <AddClientModal open={addOpen} onClose={() => setAddOpen(false)} />

      <UploadTranscriptModal
        open={uploadFor !== null}
        clientId={uploadFor?.clientId ?? null}
        episodeId={uploadFor?.episodeId ?? null}
        clientName={uploadFor?.name ?? ""}
        onClose={() => setUploadFor(null)}
        onProcessed={(recapId) => {
          setUploadFor(null);
          setOpenRecap(recapId);
        }}
      />

      <ScheduleSessionModal
        open={scheduleFor !== null}
        clientId={scheduleFor?.clientId ?? null}
        episodeId={scheduleFor?.episodeId ?? null}
        clientName={scheduleFor?.name ?? ""}
        onClose={() => setScheduleFor(null)}
      />

      <ViewIntakeModal
        open={intakeFor !== null}
        episodeId={intakeFor?.episodeId ?? null}
        clientName={intakeFor?.name ?? ""}
        inviteCode={intakeFor?.inviteCode ?? null}
        onClose={() => setIntakeFor(null)}
      />

      <RecapReviewModal
        recapId={openRecap}
        onClose={() => setOpenRecap(null)}
      />

      <ClientPanel
        clientId={selectedClientId}
        tab={selectedTab}
        onClose={closePanel}
        onChangeTab={switchTab}
        onRequestDelete={requestDeleteFromPanel}
        quickActions={({ clientId, activeEpisodeId, latestRecapId }) => {
          const c = clients?.find((x) => x._id === clientId);
          if (!c) return null;
          return (
            <>
              <PrimaryButton
                onClick={() => {
                  if (!activeEpisodeId) return;
                  setUploadFor({
                    clientId,
                    episodeId: activeEpisodeId,
                    name: c.name,
                  });
                }}
                disabled={!activeEpisodeId}
              >
                Upload transcript
              </PrimaryButton>
              <SecondaryButton
                onClick={() => {
                  if (!activeEpisodeId) return;
                  setScheduleFor({
                    clientId,
                    episodeId: activeEpisodeId,
                    name: c.name,
                  });
                }}
                disabled={!activeEpisodeId}
              >
                Schedule session
              </SecondaryButton>
              {latestRecapId && (
                <SecondaryButton onClick={() => setOpenRecap(latestRecapId)}>
                  Latest intelligence
                </SecondaryButton>
              )}
              {activeEpisodeId && (
                <SecondaryButton
                  onClick={() =>
                    setIntakeFor({
                      episodeId: activeEpisodeId,
                      name: c.name,
                      inviteCode: c.inviteCode,
                    })
                  }
                >
                  View intake
                </SecondaryButton>
              )}
            </>
          );
        }}
      />

      <DeleteClientDialog
        pending={pendingDelete}
        deleting={deleting}
        error={deleteError}
        onCancel={() => {
          if (!deleting) {
            setPendingDelete(null);
            setDeleteError(null);
          }
        }}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function DeleteClientDialog({
  pending,
  deleting,
  error,
  onCancel,
  onConfirm,
}: {
  pending: { clientId: Id<"clients">; name: string } | null;
  deleting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  // Esc closes the dialog when not in the middle of a delete.
  useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [pending, deleting, onCancel]);

  if (!pending) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="absolute inset-0 bg-ink/40"
        onClick={() => !deleting && onCancel()}
        aria-hidden
      />
      <div className="relative bg-paper border border-rule shadow-card max-w-[520px] w-full p-7">
        <h3 className="font-display text-[24px] text-ink leading-snug">
          Permanently delete {pending.name}?
        </h3>
        <p className="mt-4 text-[14px] text-ink-muted leading-relaxed">
          This erases all their intake forms, session notes, action items, prep
          briefs, session recaps, audio recordings, transcripts, follow-up
          emails, and login access. This cannot be undone.
        </p>
        {error && (
          <p
            className="mt-4 text-[13px]"
            style={{ color: "var(--red)" }}
          >
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-3 justify-end">
          <button
            onClick={onCancel}
            disabled={deleting}
            className="px-5 h-11 border border-rule text-ink hover:border-teal disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="px-5 h-11 text-paper font-medium disabled:opacity-50"
            style={{ background: "var(--red)" }}
          >
            {deleting ? "Deleting…" : "Permanently delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
