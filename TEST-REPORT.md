# TEST-REPORT — redesign-2026 Phase 1 (V1 freemium)

What I tested, what passed, what's flaky, known issues by severity, and an
honest "would I put this in front of 17 strangers" verdict. Testing was done in
a real browser (phone-width, 375px) against dev `keen-swordfish-685` with real
model + email calls, plus static/adversarial review.

Purpose framing: the 17 testers' job is VALUE validation (does the input →
process → output chain work, and does it deliver transparency → decisioning →
efficiency → growth). So the bar for this report is: all non-functional quality
(correctness, security, reliability of the core flow) is settled *by me* first.

---

## Functional — every Convex function + the full journey

### The value-chain flow (input → process → output), end to end — PASS
Signed up fresh (`/signup/practitioner`) → landed on `/desk` → added a client
(Maya, "Sleep and rest" episode; invite code issued) → scheduled tomorrow's
session → submitted real session notes → **real Sonnet call** generated a full
recap (OKRs, transformation delta, five-part client email, next-focus,
engagement signal) → it landed on the desk as pending → reviewed the draft in
the sheet → **Approve & send** → recap emailed and desk cleared → viewed the
journey as practitioner (full clinical arc) → signed in as the client and viewed
the portal (approved narrative only). Every hop produced correct output in the
right place. This is the demo, and it works.

### Individual functions — PASS
- **Episode-spine migration:** ran `backfillEpisodeSpine` (0 rows needed
  patching — dev data already conformed) and `backfillDeskItems` (created desk
  items for pre-existing recaps: 2 approved / 5 pending). Idempotent re-run
  clean. Schema then flipped `episodeId` to required and redeployed clean.
- **Journey read model:** both `forPractitioner` and `forClient` return correct
  shapes; client projection verified as approval-gated (below).
- **The desk:** `pending`, `decline`, `approveAndSend` all correct; recap→desk
  item created in the same transaction as the recap.
- **Credits:** `reserveCredit`/`refundCredit` metered correctly; chip moved
  10→9→8 as recap + prep were generated.
- **Calendar:** `schedule`/`upcoming`/`setStatus`/`getPrepBrief` correct;
  appointment surfaced on the desk's "Next sessions" strip and drove prep.
- **Prep agent:** episode-scoped brief generated on demand from the desk,
  grounded in this episode's history + intake (the episode-blind grounding is
  fixed).
- **Intake:** public intake submitted as the client; **real** AI glance-summary
  generated and stored; practitioner-name parameterized (no hardcoded name).
- **Feedback:** two notes submitted from the UI; both landed in `feedbackNotes`
  with the originating screen.

### The entitlement cap actually blocks at the boundary — PASS
Drove usage to 10/10, then attempted another recap from the UI. It was
**rejected before any model call** with a clean message ("You've used all 10 AI
credits for this month… your session is not lost"). The reserve-before-call
transaction is the enforcement point; the raw Convex error wrapper is stripped
to that friendly line via `cleanError`. (Synthetic credits were refunded after
the test; real usage left at 2.)

### Launch-blocking fixes — each directly tested, PASS
- **Forgot-password:** requested a code (generic "if an account exists…"
  screen), confirmed the stored code is **hashed** (SHA-256, not plaintext),
  wrong code → generic rejection, and a **non-existent email shows the identical
  screen** (no user enumeration).
- **Account/email change (verify-before-switch):** requested change → code sent
  to the *new* address → wrong code rejected, nothing switched. Code hashed, 15m
  expiry, 5-attempt cap, single active request.
- **Graceful no-profile state:** the old infinite "Finding your Briefcase…"
  spinner is replaced by a setup screen (become a practitioner / claim an invite)
  — reached via the handoff route for an authenticated-but-unclaimed user.
- **Signup UX:** short-password caught with a friendly line; duplicate-email maps
  to "try signing in instead."
- **Waitlist name capture:** landing form now takes name + email; verified the
  greeting personalizes and the row stores the name.
- **Prospect/practitioner surface separation:** marketing/waitlist is the public
  root; the app lives behind login under `/desk`,`/clients`,`/calendar`,
  `/settings`,`/portal` (middleware-guarded).

### Build — PASS
`next build` (Next 16 / Turbopack) compiles all 17 routes with no type errors.

---

## Adversarial security pass — PASS (1 medium found + fixed)
Full detail in SECURITY-REVIEW.md. Headlines:
- **Two-account cross-tenant attack:** a second practitioner navigating directly
  to the first's client URL got "We couldn't find that client"; their desk,
  calendar, and credit chip showed none of the victim's data. Every new function
  guards ownership first and fails closed.
- **Audience leak:** client portal DOM scanned for practitioner-only terms
  (engagement signal, note, prep, transcript, OKR) → zero matches; the
  `forClient` projection is a hard allowlist gated on desk approval.
- **Desk bypass:** traced every send path; `approveAndSend` is the only AI-content
  sender and the old direct sender is gone.
- **FIXED (medium):** outbound recap email HTML was not allowlist-stripped
  server-side (in-app preview was). Added `stripDisallowedTags`; unit-verified it
  removes `<script>`/`<img onerror>`/`<a>` while keeping formatting tags.
- **Secrets:** no keys in the client bundle (only `NEXT_PUBLIC_CONVEX_URL`); none
  in `.next/static`.

---

## Usability (90 seconds, one glance) — PASS with notes
Phone-width screenshots reviewed for the shell, desk (empty + populated), a
client journey, the review sheet, the client portal, and the marketing page.
All read calmly and hold the "ledger, not dashboard" line. The desk answers
"what needs me?" at a glance via the tab badge + slip stack. Journey arcs read
top-to-bottom without scrolling fatigue.

---

## Known issues, ranked

**None blocking.** All are low/cosmetic:
1. **[low/cosmetic]** The credit chip's small "+" glyph can read like a "×" at
   phone size. Purely visual; the number is correct. Easy swap if you dislike it
   on-device.
2. **[low]** Desk approve is an action, not a single transaction — two
   *simultaneous* approvals of the same item from two devices could double-send.
   Can't happen within one client (button disables, item clears). Documented in
   SECURITY-REVIEW §8; not fixed to avoid a rollback-on-failure complication.
3. **[low, pre-existing]** Invite codes are 6-digit numeric — a capability URL
   that's brute-forceable in principle. Unchanged from the shipped build; out of
   Phase-1 scope. Noted for later hardening.
4. **[info]** iOS PWA install (Add to Home Screen, standalone, offline shell)
   verified in a desktop browser (service worker active, manifest served, icons
   200, offline page cached) but **not yet on a physical iPhone** — that's your
   first validation step; steps are in DEMO-SCRIPT.md.

## Flaky / environment notes
- The synthetic-click path in my test harness doesn't fire native form submits;
  I drove forms via `requestSubmit()`. This is a *test-harness* quirk, not an app
  bug — real taps submit normally (the buttons are standard submit buttons).
- Exact row counts for text-heavy tables are unreliable via CLI (multiline docs);
  irrelevant to product behavior.

---

## Verdict — would I put this in front of 17 strangers?

**Yes — for its purpose, once you've done the one-device iOS install check.**

The core value chain works end to end with real AI and real email: a
practitioner can turn session notes into an approved, on-voice follow-up and a
legible client journey in the 90-second reality the product is built for. The
data boundary that matters most — nothing reaches a client without approval, and
no practitioner-only field crosses to a client — is enforced by construction and
verified by attack. Security, correctness, and the cap are settled by my testing,
which is exactly the split you asked for: the testers spend their attention on
*value*, not on finding our bugs.

The one thing I have *not* done that only you can: open it on a real iPhone.
Everything else is green. My recommendation: you do the iPhone install +
first-run pass using DEMO-SCRIPT.md, and if it feels right on the device, it's
ready for the 17 on your explicit go — not before.
