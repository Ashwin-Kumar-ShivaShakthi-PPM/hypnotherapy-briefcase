"use client";

// The client's journey — the front office. Same paper, softer light.
// Renders ONLY what the practitioner has approved at the desk
// (journey.forClient is a hard allowlist on the server).

import { useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { useRouter } from "next/navigation";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../convex/_generated/api";
import { Spinner } from "../ui/primitives";

type ClientJourney = NonNullable<
  FunctionReturnType<typeof api.journey.forClient>
>;
type PortalEpisode = ClientJourney["episodes"][number];

function fmtDate(t: number): string {
  return new Date(t).toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function fmtDateTime(t: number): string {
  return new Date(t).toLocaleString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function EpisodeArc({ episode }: { episode: PortalEpisode }) {
  return (
    <section className="border border-rule bg-paper/70 px-5 sm:px-8 py-6">
      <p className="text-[11px] tracking-[0.18em] uppercase text-accent-deep">
        {episode.status === "active"
          ? "Where we're working now"
          : "A chapter we closed"}
      </p>
      <h2 className="mt-2 font-display text-[26px] leading-tight text-ink">
        {episode.episodeTitle}
      </h2>
      <p className="mt-1 text-[13px] text-ink-faint">
        began {fmtDate(episode.startedAt)}
        {episode.closedAt ? ` · closed ${fmtDate(episode.closedAt)}` : ""}
      </p>

      {episode.nextSession && (
        <div
          className="mt-4 border-l-2 pl-4"
          style={{ borderColor: "var(--accent)" }}
        >
          <p className="text-[14px] text-ink-muted">
            Our next session:{" "}
            <span className="text-ink font-medium">
              {fmtDateTime(episode.nextSession.scheduledFor)}
            </span>
          </p>
        </div>
      )}

      {episode.entries.length === 0 ? (
        <p className="mt-5 text-[14.5px] text-ink-muted leading-relaxed italic">
          Your first session in this chapter is still ahead. Afterwards, this
          space will hold what we noticed together and the steps we agreed.
        </p>
      ) : (
        <ol className="mt-6 ruled">
          {episode.entries.map((entry) => (
            <li
              key={entry.sessionNumber}
              className="relative pl-6 pb-8 last:pb-2"
            >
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
              <p className="text-[11.5px] tracking-[0.14em] uppercase text-ink-faint">
                Session {entry.sessionNumber} ·{" "}
                {new Date(entry.sessionDate).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "long",
                })}
              </p>
              {entry.transformationDelta && (
                <p className="mt-2 font-display text-[20px] leading-snug text-ink">
                  {entry.transformationDelta}
                </p>
              )}
              {entry.outcomesToExpect.length > 0 && (
                <div className="mt-3">
                  <p className="text-[11px] tracking-[0.12em] uppercase font-semibold text-ink-muted mb-1.5">
                    In the days ahead
                  </p>
                  <ul className="space-y-1.5">
                    {entry.outcomesToExpect.map((o, i) => (
                      <li
                        key={i}
                        className="flex gap-2.5 text-[14.5px] leading-relaxed text-ink-muted"
                      >
                        <span
                          className="mt-[0.55em] h-[5px] w-[5px] shrink-0 rounded-full"
                          style={{ background: "var(--accent)" }}
                          aria-hidden
                        />
                        {o}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {entry.actionItems.length > 0 && (
                <div className="mt-3">
                  <p className="text-[11px] tracking-[0.12em] uppercase font-semibold text-ink-muted mb-1.5">
                    Where we go from here
                  </p>
                  <ol className="space-y-2">
                    {entry.actionItems.map((a, i) => (
                      <li key={i} className="text-[14.5px] leading-relaxed">
                        <span className="text-accent-deep font-medium mr-1.5">
                          {a.step}.
                        </span>
                        <span className="text-ink">{a.action}</span>
                        {a.when && (
                          <span className="text-ink-faint"> — {a.when}</span>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              {entry.nextFocus && (
                <p className="mt-3 text-[13.5px] text-ink-muted italic">
                  Next time, we turn toward: {entry.nextFocus}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default function PortalPage() {
  const journey = useQuery(api.journey.forClient);
  const { signOut } = useAuthActions();
  const router = useRouter();

  return (
    <div className="dusk paper-grain min-h-dvh flex flex-col">
      <header className="pt-safe border-b border-border-tertiary">
        <div className="mx-auto w-full max-w-[720px] px-5 h-14 flex items-center justify-between">
          <span className="text-[11px] tracking-[0.2em] uppercase text-ink-muted">
            Your journey
          </span>
          <button
            onClick={async () => {
              await signOut();
              router.replace("/login");
            }}
            className="text-[13px] text-ink-faint underline underline-offset-2"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[720px] px-5 py-10 pb-safe">
        {journey === undefined && (
          <div className="py-16 flex justify-center">
            <Spinner label="Opening your journey…" />
          </div>
        )}

        {journey === null && (
          <div className="py-16 text-center">
            <p className="font-display text-[26px] text-ink">
              Your space is almost ready.
            </p>
            <p className="mt-3 text-ink-muted max-w-[420px] mx-auto leading-relaxed text-[14.5px]">
              Your account isn't linked to a practitioner yet. If you were
              given an invite code, use it on the sign-up page — or ask your
              practitioner for a fresh one.
            </p>
          </div>
        )}

        {journey && (
          <>
            <div className="rise">
              <h1 className="font-display text-[36px] sm:text-[46px] leading-[1.08] text-ink">
                Hello, {journey.client.name.split(" ")[0]}.
              </h1>
              <p className="mt-3 text-ink-muted text-[15px] leading-relaxed max-w-[520px]">
                This is the quiet space where your work with{" "}
                {journey.practitionerName} lives. Your data is private and
                encrypted.
              </p>
            </div>

            <div className="mt-9 space-y-6">
              {journey.episodes.map((ep, i) => (
                <div
                  key={i}
                  className="rise"
                  style={{ animationDelay: `${i * 0.09}s` }}
                >
                  <EpisodeArc episode={ep} />
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
