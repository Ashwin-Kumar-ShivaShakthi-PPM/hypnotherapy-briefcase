"use client";

// The practitioner shell: header wordmark + credit meter, content, and a
// thumb-reach bottom tab bar (Desk · Clients · Calendar · Settings).
// Every screen inside is designed for 90 seconds and one glance on a phone.

import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Sheet, Spinner } from "../ui/primitives";

function CreditChip() {
  const credits = useQuery(api.entitlements.creditStatus);
  if (!credits) return null;
  const low = credits.remaining <= 2;
  return (
    <Link
      href="/settings"
      className={`inline-flex items-center gap-1.5 border px-2.5 h-8 text-[12px] font-medium ${
        low
          ? "border-amber text-amber bg-amber-soft"
          : "border-rule text-ink-muted bg-paper-card"
      }`}
      aria-label={`${credits.remaining} of ${credits.cap} AI credits left this month`}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M12 2v20M2 12h20" transform="rotate(45 12 12)" />
      </svg>
      {credits.remaining}/{credits.cap}
    </Link>
  );
}

const TABS = [
  {
    href: "/desk",
    label: "Desk",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 6h16M6 10h12M8 14h8" />
        <path d="M3 18h18" strokeWidth="2.2" />
      </svg>
    ),
  },
  {
    href: "/clients",
    label: "Clients",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 20c1.2-3.4 3.8-5 7-5s5.8 1.6 7 5" />
      </svg>
    ),
  },
  {
    href: "/calendar",
    label: "Calendar",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
        <path d="M3.5 9.5h17M8 3v4M16 3v4" />
      </svg>
    ),
  },
  {
    href: "/settings",
    label: "Settings",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
      </svg>
    ),
  },
];

function FeedbackPill({ screen }: { screen: string }) {
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const submit = useMutation(api.feedback.submit);

  const send = async () => {
    if (!comment.trim()) return;
    setState("sending");
    try {
      await submit({ screen, comment });
      setState("sent");
      setComment("");
      setTimeout(() => {
        setOpen(false);
        setState("idle");
      }, 1200);
    } catch {
      setState("idle");
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Leave feedback"
        className="fixed right-4 z-30 inline-flex items-center gap-1.5 border border-rule bg-paper-card/95 px-3 h-9 text-[12px] font-medium text-ink-muted shadow-card"
        style={{ bottom: "calc(76px + env(safe-area-inset-bottom, 0px))" }}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <path d="M4 20l1.2-4.2A8 8 0 1 1 8.5 18L4 20z" />
        </svg>
        Feedback
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="A quick note">
        <p className="text-[14px] text-ink-muted leading-relaxed">
          What just felt unclear, slow — or gave you confidence? One line is
          plenty. It lands directly with the founder.
        </p>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={4}
          maxLength={1000}
          placeholder="e.g. I wasn't sure the email had actually gone out…"
          className="mt-4 w-full px-4 py-3 bg-paper-card border border-rule text-[15px] text-ink placeholder:text-ink-faint focus:outline-none focus:border-accent"
        />
        <div className="mt-4">
          <button
            onClick={send}
            disabled={state !== "idle" || !comment.trim()}
            className="w-full h-12 text-paper font-medium disabled:opacity-60"
            style={{ background: "var(--button-primary-bg)" }}
          >
            {state === "sent"
              ? "Thank you — noted."
              : state === "sending"
                ? "Sending…"
                : "Send to the founder"}
          </button>
        </div>
      </Sheet>
    </>
  );
}

export default function PracticeLayout({ children }: { children: ReactNode }) {
  const me = useQuery(api.users.me);
  const pendingItems = useQuery(api.desk.pending);
  const pathname = usePathname();
  const router = useRouter();

  // Role gate: only practitioners belong here.
  useEffect(() => {
    if (me === undefined) return;
    if (me.role === "client") router.replace("/portal");
    else if (me.role === "unclaimed") router.replace("/handoff");
    else if (me.role === "none") router.replace("/login");
  }, [me, router]);

  if (me === undefined || me.role !== "practitioner") {
    return (
      <div className="min-h-dvh flex items-center justify-center paper-grain">
        <Spinner label="Opening your Briefcase…" />
      </div>
    );
  }

  const deskCount = pendingItems?.length ?? 0;

  return (
    <div className="min-h-dvh flex flex-col paper-grain">
      <header className="pt-safe sticky top-0 z-30 bg-paper/95 backdrop-blur-sm border-b border-border-tertiary">
        <div className="mx-auto w-full max-w-[760px] px-4 h-14 flex items-center justify-between">
          <Link href="/desk" className="flex items-center gap-2.5 text-accent">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="3" y="7" width="18" height="13" rx="1.5" />
              <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" />
              <path d="M3 12h18" />
            </svg>
            <span className="text-[11px] tracking-[0.2em] uppercase text-ink-muted">
              Briefcase
            </span>
          </Link>
          <CreditChip />
        </div>
      </header>

      <main className="flex-1 w-full mx-auto max-w-[760px] px-4 pt-5 pb-32">
        {children}
      </main>

      <FeedbackPill screen={pathname ?? "unknown"} />

      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 bg-paper/97 backdrop-blur-sm border-t border-rule pb-safe"
      >
        <div className="mx-auto max-w-[760px] grid grid-cols-4">
          {TABS.map((tab) => {
            const active =
              pathname === tab.href || pathname?.startsWith(tab.href + "/");
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`relative flex flex-col items-center gap-0.5 pt-2.5 pb-2 text-[11px] font-medium transition-colors ${
                  active ? "text-accent-dark" : "text-ink-faint"
                }`}
              >
                <span className="relative">
                  {tab.icon}
                  {tab.href === "/desk" && deskCount > 0 && (
                    <span
                      className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-semibold text-paper flex items-center justify-center"
                      style={{ background: "var(--accent)" }}
                    >
                      {deskCount}
                    </span>
                  )}
                </span>
                {tab.label}
                {active && (
                  <span
                    aria-hidden
                    className="absolute top-0 h-[2.5px] w-9"
                    style={{ background: "var(--accent-dark)" }}
                  />
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
