# DECISIONS — redesign-2026 Phase 1

Significant aesthetic, UX, and architectural calls made during the V1 build,
with reasoning. Pairs with BRIEF.md (the spec) and SECURITY-REVIEW.md.

---

## Aesthetic direction

### Chosen: (c) purple-anchored — but as *ink*, not a violet wash. Blended with (b)'s paper/ledger material.

The brief offered (a) my own judgment, (b) deepen the existing paper/ink/teal,
(c) a purple-anchored hypnotherapy scheme. I chose **(c), executed as a blend
with (b)'s material honesty** — and deliberately *not* a generic violet SaaS
gradient.

**Why purple, and why "ink":** purple is a real convention in hypnotherapy —
transformation, the subconscious, intuition — and it carries client-facing
recognition the brief asked me to respect. But the failure mode of purple in
software is the lavender-gradient-on-white "AI startup" look, which would
directly violate "zero generic-AI aesthetics." The move that avoids that:
treat the purple as **plum ink on warm ledger paper**, not as a fill. The
accent (`#5b3a70` plum, deepening to `#241234`) behaves like a fountain pen on
a casebook page — it appears in hairline rules, the timeline spine, the single
"this needs you" signal, and display capitals, never as a big saturated area.
The background stays warm paper (`#faf7f1`) with a real multiply-blend grain
texture, and content sits on ruled lines. This keeps the "practice ledger, not
a SaaS dashboard" constant intact while giving the product the purple identity
the persona's field expects.

**Legacy-token bridge:** the old build's teal tokens (`--teal*`) are aliased to
the new plum variables rather than find-replaced. This let the untouched intake
and roadmap surfaces re-theme for free and kept the diff small — a deliberate
low-risk retheme rather than a rewrite.

### Typography: Fraunces (display) + Schibsted Grotesk (body)

Rejected the old Instrument Serif / DM Sans pairing as too soft and too common.
**Fraunces** — a "wonky" old-style serif with optical-size and SOFT/WONK axes —
gives the display type genuine editorial character (the journey's transformation
lines read like margin notes in a hand-set book), which is exactly the
"someone's practice, kept by hand" feeling the product needs. **Schibsted
Grotesk** for body: a grotesk with warmth and excellent small-size legibility on
a phone, distinct from the Inter/Roboto default I was explicitly told to avoid.
This pairing is the single biggest driver of "this doesn't look AI-generated."

### Two offices, one material, different light

Same paper and ink both sides, but the **client portal** uses a softer "dusk"
wash (a faint plum gradient at the top of the page) and larger, calmer type.
The practitioner surfaces are denser and higher-contrast — a working desk. The
client space is quieter — a room you're invited into. Justified because the
audiences differ: the practitioner is scanning in 90 seconds; the client is
reflecting. One material system keeps them recognizably the same product (the
"two windows on one clinical model" idea made visual).

---

## UX / navigation / interaction

### Bottom tab bar (Desk · Clients · Calendar · Settings), not a hamburger or sidebar

The governing test is 90 seconds, one glance, on a phone. A solo practitioner
between sessions needs the four working surfaces one thumb-tap apart. A bottom
tab bar puts them in the thumb arc; the **Desk tab carries a live count badge**
so "how many approvals are waiting" is answerable without opening anything —
that *is* the 90-second glance. Rejected a sidebar/hamburger (hides the one
number that matters) and rejected a KPI-card home screen (that's the
SaaS-dashboard the brief forbids).

### The desk as a stack of slips you clear

The desk is the architectural center (locked decision), so its *interaction*
had to earn that. It's a vertical stack of paper slips; each shows the client,
the transformation line in serif, and the draft subject — enough to decide at a
glance. Tapping opens a **bottom sheet** (thumb-reachable) with the full draft;
approve/edit/decline are three taps. On resolve the slip animates away
(`slip-away`) so the stack visibly shrinks — the "clearing my desk" feeling that
makes an approval queue satisfying instead of a chore. This is the moment that
determines whether the approval gate feels like control or like homework; I
spent the most interaction care here.

### The journey as a vertical arc, not a table

Both offices render the client journey as a **timeline down the page**: episodes
as sections, sessions as ledger entries on a ruled spine, the transformation
delta pulled out in display serif like a margin note, next-focus at the foot.
The original build's flat "Session N" list was the exact gap the clinical-
intelligence review identified — it never showed the *shape* of a client's
progress. Rendering it as an arc makes transformation legible at a glance, which
is the whole product thesis. Practitioner arcs carry the clinical layer
(signals, notes, prep, desk status); the client arc carries only approved
narrative. Same component idea, two projections — the read model made visual.

### Bottom sheets over modals/new routes for every focused task

Add-client, add-session, schedule, prep, review, feedback, new-episode — all
bottom sheets. On a phone a sheet keeps context (the journey stays visible
behind it), is dismissable with a thumb, and never triggers a full navigation.
This is the 2026 phone pattern that serves the persona better than the old
build's full-page modals.

### Loading and empty states are part of the product, not afterthoughts

Skeletons are faint ruled-paper shimmer, not grey boxes — the material persists
even while loading. Empty states are written to *coach the next action* in the
product's voice ("The desk is clear." / "Your register is empty.") with a single
primary action, never a dead end. For a hesitant solo practitioner, an empty
screen that tells them what happens next is the difference between confidence and
confusion.

### Feedback affordance: always-present pill → one-line sheet

A small "Feedback" pill floats above the tab bar on every practitioner screen.
One tap → a sheet whose prompt asks about **confidence, clarity, and time
saved** (not bugs), matching the validation purpose. It records the screen it
was opened from, so the founder sees *where* friction was felt. Kept
deliberately lightweight per the brief — nothing heavier.

---

## Architecture / implementation calls

### Credit cap enforced transactionally, reserve-before-call, refund-on-failure

The 10/mo cap is enforced in a Convex **mutation** (`reserveCredit`) that
count-checks and inserts one `usageEvent` in a single serializable transaction,
*before* the model call. Two concurrent AI actions cannot both pass an exhausted
cap. If the model call or persistence then fails, the credit is refunded. This
makes the cap trustworthy at the boundary (a tester hitting the wall sees a
clean message, and a failed generation never silently costs them a credit).

### The desk is the only client-send path; the old direct sender was removed

`deskActions.approveAndSend` is the single code path that emails a client AI
content, gated on a `pending`→`approved` desk item. The old
`sessions.sendRecapEmail` (which sent directly) was deleted, not deprecated —
so "no agent output reaches a client without approval" is enforced by there
being no other door, not by convention. (Traced and confirmed in the security
pass.)

### Model routing is a per-module seam

`convex/aiConfig.ts` centralizes model choice so the free tier's inference model
is one constant to change per tier — the cost seam the tier ladder needs, without
touching agent code. Voice prompts are parameterized per practitioner (the old
build hardcoded one name), which was also a correctness/tenancy fix.

### Ambiguity calls logged here (per the "make the call and log it" rule)
- **Prep is generated on demand from the desk/calendar, not auto-generated on
  scheduling.** Auto-generating would spend a capped practitioner's credit
  without an explicit action — bad on a 10-credit plan. So scheduling is free;
  prep is a deliberate one-tap spend.
- **Recap generation resolves the episode automatically** (active episode, or
  the client's only episode) so the 90-second flow isn't blocked by a required
  dropdown when there's only one sensible answer; the selector appears only when
  the client has multiple episodes.
- **Kept the security-reviewed cascade-delete** on the client journey (moved
  into the journey page, extended to the new tables) rather than rebuild it —
  it was already audited and correct.
