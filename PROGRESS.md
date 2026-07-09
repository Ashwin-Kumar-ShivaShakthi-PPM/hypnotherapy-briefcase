# PROGRESS — redesign-2026 Phase 1 (V1 freemium)

Checkpoint reconstructed 2026-07-08 after a usage-limit interruption. Source of
truth for "where are we" if a session dies. Pairs with BRIEF.md (spec) and
CODEX-INCIDENT-REPORT.md (dev is clean, settled — do not re-verify).

## Commits on redesign-2026 (all pushed to local branch, NOT yet to GitHub)
- 338c406 BRIEF.md
- 96ab615 backend: episode spine + migration, journey read model, desk v1,
  entitlements/credits, appointments, auth fixes, parameterized voice
- a5b2164 frontend: violet-ink ledger shell, desk, journeys (both offices),
  calendar, settings, auth flows, PWA shell
- 731cbc6 e2e fixes: parameterized intake, shared convex error cleaner,
  client-facing voice rules in recap prompt, PWA icons
- 191b763 security: outbound email HTML allowlist strip + SECURITY-REVIEW.md
- a26c0d7 CODEX-INCIDENT-REPORT.md (read-only forensic)

## DONE (built + committed + browser-tested this session)
Backend (all deployed to dev keen-swordfish-685, migrations run):
- Episode spine required (sessions/recaps/prepBriefs/intakeForms); backfill +
  desk-backfill migrations run on dev.
- `journey.ts`: one read model, two audience projections. Client projection is
  a hard field allowlist gated on desk approval. (leak-scanned clean)
- `desk.ts` + `deskActions.ts`: unified approval queue; approveAndSend is the
  ONLY client-send path. Old direct sendRecapEmail removed.
- `entitlements.ts`: transactional 10-credit/mo cap (reserve-before-call +
  refund-on-failure). Boundary block verified (10/10 → clean cap message).
- `appointments.ts` calendar-lite; prep tied to appointments, on-demand.
- Episode-scoped AI grounding + intake in recap/prep prompts; per-practitioner
  voice; input length caps; prompt-injection delimiting.
- Auth: forgot-password (Resend OTP, hashed, 15m, single-use, no enumeration);
  email change verify-before-switch (hashed code, 5 attempts); graceful
  no-profile setup screen.
- `authz.ts` shared ownership helpers (reuses existing pattern).
- feedback.ts; waitlist name capture; cascade delete extended to new tables.
Frontend (violet-ink "ledger not dashboard", Fraunces + Schibsted Grotesk,
phone-first, bottom tab bar):
- Practice shell (desk/clients/calendar/settings + credit chip + feedback pill)
- Desk (slip stack + review sheet w/ sanitized preview + plain-text edit)
- Journey both offices (episode arcs, ruled timeline)
- Clients list, client journey w/ add-session/schedule/new-episode/delete
- Calendar-lite, Settings (name/email/credits/signout)
- Portal rewrite (approved-only), forgot-password, handoff setup, signup fixes
- PWA: manifest + service worker offline shell + icons (192/512/180),
  iOS meta — verified in browser (sw active, offline cached, icons 200)
Security: adversarial pass done; two-account cross-tenant attack denied;
SECURITY-REVIEW.md written (1 medium found+fixed: outbound email HTML strip).

## NOT DONE (remaining Phase-1 deliverables)
1. DECISIONS.md — aesthetic + UX rationale (direction choice, desk/journey UX).
   Commissioned deliverable. NOT written.
2. TEST-REPORT.md — pass/flaky/known-issues + "17 strangers" verdict. NOT
   written (testing itself was DONE this session; only the doc is missing).
3. DEMO-SCRIPT.md — 5-min walkthrough mapped to the value chain + iOS install
   steps. NOT written.
4. Push redesign-2026 to GitHub → Vercel preview URL (the phone deliverable).
   NOT done. Needs: git push, then confirm Vercel preview env has Convex/Resend/
   Anthropic keys for dev, and report Deployment Protection posture (do NOT
   change setting without approval).

## Known issues / notes for TEST-REPORT
- Credit chip glyph reads a bit like "×" at small size — cosmetic, logged.
- session/recap/etc. exact row counts unreliable via CLI (multiline docs) —
  not a product issue.
- Preview access posture (unindexed, behind login, dev data) to confirm in
  deliverables step.

## Governing rules still in force
Dev only (keen-swordfish-685); never prod (fiery-moose-68); never production
branch. Desk approval gate non-negotiable. 90-seconds-one-glance test per screen.
