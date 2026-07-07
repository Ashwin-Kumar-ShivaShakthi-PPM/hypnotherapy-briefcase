# BRIEF — briefcase redesign (approved 2026-07-07)

the durable spec. if a session dies, the next one builds from this file.
design doc history: chat session 2026-07-06/07. build branch: `redesign-2026`.

## the persona (governs everything)

a solo hypnotherapist with ZERO staff — no admin, no tech support, no marketing
help. between sessions they have **90 seconds and one glance**. this product is
their entire back office and their growth engine, and they must trust it
completely. every screen is judged against: *90 seconds, one glance, on a phone.*

## the product

a **practice operating system** covering the full revenue loop:
acquisition → engagement/retention → monetization → daily operations →
client-facing journey experience. front office (client) and back office
(practitioner) are two windows on ONE clinical data model.

## market positioning (for all pricing/copy work)

competitors charge $49–99/mo plus paid add-ons (AI notes alone is a $35/mo
add-on at the category leader). our ladder is **everything-included-per-tier —
"no add-on ambushes."**

## locked decisions

1. **the desk** is the single unified approval surface — every agent writes
   drafts to one queue; one phone screen; approve/edit/decline per item.
2. **audience determines autonomy**: practitioner-only output runs
   autonomously; anything a client or the public sees passes the desk.
   templated transactional messages (fixed text approved once as a template)
   may auto-send **only as an explicit, revocable practitioner opt-in — never
   a default** (amendment 1). generated text NEVER auto-sends.
3. **client companion = navigator, not therapist**: surfaces only
   practitioner-approved artifacts; clinical questions are captured and
   routed to the desk as drafted replies. (phase 2+, principle applies now.)
4. **client payments live at the $29 tier** (phase 2).
5. **entitlements checks reuse the exact existing authz pattern** —
   `getAuthUserId(ctx)` → practitioner lookup via `by_userId` index →
   ownership match on `practitionerId` — extended, not reinvented (amendment 2).
6. **episode spine**: `episodeId` is required on sessions, recaps, prepBriefs,
   intakeForms. legacy rows backfill into a "General" episode per client.
7. **journey read model**: one convex query layer assembling
   episode → intake → sessions → recaps → nextFocus, with an `audience`
   parameter. `practitioner` = everything; `client` = hard allowlist of
   approved artifacts only (transformation deltas, outcomes, action items,
   next focus). engagement signals, practitioner notes, prep content,
   transcripts NEVER cross to the client projection.
8. **verify-before-switch** on email change; forgot-password is
   launch-blocking; no user enumeration in auth error messages.
9. **model routing is a per-module config** (cost seam). free tier may run
   cheaper models; prompts must be parameterized per practitioner (the old
   `lib/voice.ts` hardcoded one practitioner's name — fixed in the rebuild).

## tier ladder (architecture must support; only FREE ships in v1)

| tier | price | contents (everything included, no add-ons) |
|---|---|---|
| free "the briefcase" | $0 | records, episodes, journey views (both offices), portal, desk, calendar-lite, **10 AI credits/mo** |
| practice | $29 | unlimited core AI, follow-up sending, holding-the-space library (manual), client packages + stripe payments |
| growth | $99 | history chat, automated touches, ICP + social content, referral/testimonial engine, analytics |
| front desk | $249 | voice front office (300 min incl.), voice dictation + voice history query |

upgrade triggers ride practice growth: credit cap → $29; full book (~15+
active clients) → $99; missed prospect calls cost money → $249.

## phase 1 scope (VERSION 1 — this build)

**purpose**: validation product for 17 waitlist testers. their attention goes
to VALUE (information transparency → informed decisioning → operational
efficiency → practice growth), not bug-finding. all non-functional quality is
settled before they see it.

in scope:
- launch-blocking fixes: forgot-password (resend OTP via password provider
  `reset` flow), signup UX, graceful no-profile state (replace the infinite
  "Finding your Briefcase…" spinner), account/email change
  (verify-before-switch), waitlist name capture, prospect/practitioner
  surface separation (marketing pages vs app shell)
- episode spine migration (required episodeId + "General" backfill)
- journey read model with audience param; journey views in BOTH offices
- the desk v1 (recap-email approval migrated into `deskItems`)
- capped AI: 10 credits/mo, episode-aware prompts (prep + recap grounded in
  the episode's own history + intake, not a flat cross-episode recap list)
- calendar-lite: `appointments` table; next session surfaces on the desk
- PWA shell (manifest, icons, service worker offline shell), phone-first
- entitlements + `usageEvents` metering enforcing the free cap server-side
- feedback affordance: one tap → comment box → `feedbackNotes` table

explicitly OUT (phase 2+): stripe (both directions), push notifications,
holding-the-space, companion chat, practitioner history chat, growth suite
(ICP/content/referrals), voice, native apps.

## new tables (phase 1)

- `appointments` — clientId, practitionerId, episodeId, scheduledFor, status
- `deskItems` — practitionerId, clientId, episodeId, kind (v1:
  "recap_email"), payload refs, status pending/approved/declined, audit
  timestamps
- `entitlements` — practitionerId, tier ("free"), overrides
- `usageEvents` — practitionerId, kind ("ai_credit"), refs, createdAt;
  monthly window queries enforce the cap
- `feedbackNotes` — practitionerId, screen, comment, createdAt
- `emailChangeRequests` — userId, newEmail, codeHash, expiresAt, usedAt
- waitlist gains `name` field

## security invariants (adversarial pass must prove these)

1. every function: authz check FIRST, fail closed; two-account cross-tenant
   attack test passes
2. client journey projection: field allowlist proven by direct query — no
   practitioner-only data reaches a client session
3. no send-capable code path bypasses the desk
4. reset tokens: expiring, single-use, no enumeration; email change:
   verify-before-switch
5. client/prospect input (intake, feedback, waitlist) is length-capped,
   never rendered as HTML, and AI prompt injection is mitigated (untrusted
   input clearly delimited; outputs coerced/validated as today)
6. no secrets in client bundles, URLs, or logs

## deployment rules (non-negotiable)

- ALL work on `redesign-2026`; never push to `production` branch
- build/test against dev convex `keen-swordfish-685` ONLY; production
  `fiery-moose-68` untouched until a separate deliberate promote decision
- preview deployments are the test surface; preview is for the founder's
  validation only until explicit go
- rollout: build → founder validates on iPhone → iterate → explicit go →
  the 17

## deliverables per build round

preview URL (phone-testable) · BRIEF.md · DECISIONS.md · SECURITY-REVIEW.md ·
TEST-REPORT.md · DEMO-SCRIPT.md (5-min walkthrough mapped to the value chain,
with iOS add-to-home-screen steps).
