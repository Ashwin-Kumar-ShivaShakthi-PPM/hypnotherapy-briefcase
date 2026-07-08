# CODEX-INCIDENT-REPORT — dev deployment reconciliation

**Date:** 2026-07-08 · **Mode:** read-only forensic (no mutations executed)
**Deployment examined:** `dev:keen-swordfish-685` (shared dev Convex)
**Production (`fiery-moose-68`):** NOT queried, NOT touched — see §6.

Every claim in the two handoff docs was treated as a claim to verify, not a
fact to trust. Verification was done by inspecting the actual deployed state
of dev directly (`convex function-spec`, `convex data`) — all read-only.

---

## TL;DR

**Your V1 is intact and is the live state of dev.** Both of you ran
`convex dev --once` against the same dev deployment; **you pushed last**, so
the deployed **functions and schema on dev are 100% yours.** Codex's functions
and schema definition were overwritten by your later pushes.

The one real artifact: **three empty orphan tables** Codex's earlier schema
created — `prospects`, `clientPackages`, `practicePackages` — still physically
exist in the datastore (0 rows each). They are **not in your deployed schema,
not referenced by any live function, and cannot receive writes.** They are
inert clutter, not a functional risk.

**No data was lost. No Codex data rows survive. Your code baseline (local +
GitHub) was never touched.** Recommended fix and its ranking in §7. **Nothing
has been changed — awaiting your approval before any cleanup.**

---

## 1 · Code baseline (local + git) — VERIFIED INTACT

- My branch `redesign-2026` holds my 5 commits (`338c406` BRIEF → `191b763`
  security), unchanged.
- **None** of Codex's four commits (`9e6201c`, `97d0746`, `fce31c8`,
  `5606232`) exist in my repository (`git cat-file` → all absent). Codex worked
  in a *separate workspace/clone* that also happened to be named
  `redesign-2026`; those commits never entered my repo or GitHub remote.
- Working tree clean apart from the untracked handoff docs. All my
  `convex/`, `app/`, `lib/` work is committed.
- `.env.local` → `keen-swordfish-685` (dev) only.

Conclusion: the "your code baseline is intact" claim is **confirmed
independently**, not just trusted.

---

## 2 · Who owns the live dev state — VERIFIED: YOU

Convex `convex dev --once` / `deploy` **fully replaces** the deployment's
function bundle and schema definition with the pushing workspace's. Both
parties pushed; last writer wins. Evidence that the last writer was me:

**Deployed function modules on dev (`convex function-spec`):**

```
account, accountActions, analytics, appointments, auth, clients, desk,
deskActions, emailStatus, entitlements, episodes, feedback, intake,
intakeQueries, journey, migrations, onboarding, prep, recaps,
sessionInternal, sessions, users, waitlist, waitlistActions
```

- This is **exactly my module set.**
- Codex's distinctive modules — `monetization`, `practice`, `prospects`,
  `usage` (named in both handoff docs) — are **absent**. They were removed
  when my bundle replaced Codex's.
- Modules only I authored — `accountActions`, `deskActions`, `migrations`,
  `intakeQueries`, `sessionInternal`, `analytics`, `emailStatus` — are
  **present**.

**Deployed schema (`convex function-spec`):** contains **none** of the
Codex-only identifiers `prospects`, `clientPackages`, `practicePackages`,
`practiceStage`, `by_practitioner_key`, `by_practitioner_scheduled`,
`by_practitioner_key_period`. The live schema definition is purely mine.

So: **functions = mine, schema definition = mine.** Not a blend at the
code/schema layer.

---

## 3 · Actual tables + row counts on dev

`convex data` (table list) and per-table counts (piped through `wc`, so **no
row values were printed** — counts only). Text-heavy tables flagged as
approximate; see §8.

| Table | Rows | Origin / note |
|---|---|---|
| `prospects` | **0** | ⚠️ Codex orphan — not in my schema |
| `clientPackages` | **0** | ⚠️ Codex orphan — not in my schema |
| `practicePackages` | **0** | ⚠️ Codex orphan — not in my schema |
| `appointments` | 1 | mine (Maya's scheduled session) |
| `deskItems` | 8 | mine (backfill 7 + Maya's new 1) |
| `entitlements` | 0 | mine (lazily created; none written yet) |
| `usageEvents` | 2 | mine (Maya recap + prep credits; test seeds refunded) |
| `feedbackNotes` | 2 | mine (E2E feedback tests) |
| `emailChangeRequests` | 1 | mine (email-change E2E test) |
| `waitlist` | 25 | pre-existing shared-dev test/real mix (~24) + 1 mine |
| `practitioners` | 3 | 1 pre-existing (Ashwin) + priya + attacker (mine) |
| `clients` | 7 | 6 pre-existing test + Maya (mine) |
| `episodes` | 7 | 6 pre-existing + Maya's "Sleep and rest" |
| `sessions` | ≈≥1 | count unreliable (multi-line transcript) — see §8 |
| `sessionRecaps` | ≈8 | pre-existing test recaps + Maya's |
| `intakeForms` | ≈5 | count approximate |
| `prepBriefs` | ≈3 | count approximate |
| `users` | 5 | 2 pre-existing + priya/attacker/maya (mine) |
| `authAccounts` | 5 | matches `users` |

**The three orphan tables are empty.** No Codex data rows exist anywhere in
dev. Every non-empty table is either pre-existing shared-dev test data (which
predates both of us) or my own E2E test rows from 2026-07-07.

---

## 4 · Is your V1 on a clean foundation? — YES, with inert drift

- **Functions:** clean — 100% yours (§2).
- **Schema definition:** clean — 100% yours (§2).
- **Data integrity:** clean — a Convex deploy validates every existing document
  against the pushed schema. My schema pushes **succeeded repeatedly**, which
  is positive proof that **all live rows conform to my V1 schema** (e.g. no
  `waitlist` row carries Codex's `practiceStage`, or the push would have
  failed validation).
- **The only drift:** 3 empty, undeclared orphan tables (+ their Codex-era
  indexes) sitting in the datastore. They are unreachable — not in the schema,
  not referenced by any deployed function, no writer exists — so they cannot
  affect behaviour, the demo, or data integrity. **My full E2E test pass on
  2026-07-07 ran against exactly this dev state and succeeded end-to-end**,
  which is empirical confirmation the drift is harmless.

Verdict: **not a muddle.** It's your clean V1 plus three inert ghost tables.

---

## 5 · The "stray test auth account"

The handoff attributes an "account already exists" signup symptom to Codex's
testing. Reconciling the auth counts: `users` = 5 = 2 pre-existing (from the
original shared dev) + my 3 test users (priya, attacker, maya). That leaves
**no clearly-surplus account** in the current counts — meaning either Codex's
signup attempt *collided with* an existing account and created nothing (fully
consistent with the "already exists" error it reported), or one account I've
attributed to "pre-existing" is in fact Codex's stray.

I did **not** dump auth-account emails to isolate it by identity (read-only
mode + no secrets/PII in output). It does not matter which it is: dev holds
only test accounts, production is separate, and every cleanup option in §7
disposes of it. Flagged as a residual in §8.

---

## 6 · Production (`fiery-moose-68`) — untouched (by evidence, not by probing)

I did **not** run any command against production — the hard rule ("never touch
the production Convex deployment") and the standing "report-only ⇒ avoid
anything that could mutate config" rule both apply, and a forensic pass is not
a reason to point tooling at prod. Production-untouched rests on:

1. This session issued **no `--prod` command** at any point.
2. `.env.local` targets `keen-swordfish-685` only; `convex dev --once` (the
   only command either party ran) acts on that dev deployment, never prod.
3. Both Codex handoff docs independently state prod and the 17 real waitlist
   signups were not touched.

If you want positive confirmation of the 17 rows, I can run a single read-only
`convex data waitlist --prod` **with your explicit approval** — I won't do it
unprompted.

---

## 7 · Recommended fix — ranked by safety / simplicity

Dev holds **only test data**; production is separate and safe. That makes even
aggressive cleanup low-stakes. Ranked:

**① RECOMMENDED — Delete the 3 empty orphan tables; change nothing else.**
`prospects`, `clientPackages`, `practicePackages` are empty, so dropping them
loses nothing and makes the datastore match your schema exactly ("100% yours").
Convex has no CLI drop-table, so this is a one-click-each action in the Convex
dashboard (a config-class operation → needs your approval; I will not do it
unprompted). Lowest effort that achieves the stated goal. Your V1 already runs
on this foundation, so nothing else needs to change.

**② ZERO-TOUCH ALTERNATIVE — Do nothing.** The orphan tables are provably
inert (empty, unschema'd, unreferenced, unwritable). Your V1 is already
correct and tested on the current state. Accept 3 ghost tables as cosmetic
debt. Safest possible (no operations at all); only downside is the datastore
isn't literally pristine.

**③ ASSESSED — Full dev reset / redeploy (safe but overkill).** You explicitly
asked me to assess this. It **is** safe: dev is test-only, prod is untouched,
so nothing irreplaceable is at risk. But it is the **most operations for the
least benefit** — Convex has no single "reset deployment" command, so it means
clearing every table's rows (dashboard or a temporary clear mutation) plus
dropping the orphans, then re-seeding demo data. Your functions/schema are
*already* deployed and correct, so a redeploy changes nothing there. I do
**not** recommend it unless you specifically want a pristine, self-authored
demo dataset for the iPhone validation — in which case a lighter version
(option ① + clear just my transient E2E test rows and seed a clean demo
client) gets you there with far less blast radius than a full wipe.

**Orthogonal, optional (any option):** clear my throwaway E2E accounts
(priya/attacker/maya test users) and the pre-existing legacy test clients so
your validation starts from a clean, self-created dataset. Preference, not a
correctness need.

My advice: **① for a clean datastore, or ② if you'd rather touch nothing.**
Both leave you with a trustworthy, 100%-yours V1 foundation. Reset (③) is
available but unnecessary.

---

## 8 · What I could NOT verify (honest limits)

1. **Exact row counts for text-heavy tables** (`sessions`, `sessionRecaps`,
   `intakeForms`, `prepBriefs`). My count method pipes `convex data` through a
   line counter to avoid printing PII/values; documents with embedded newlines
   (transcripts, recap HTML) defeat line-counting. `sessions` displayed as `0`,
   which is certainly an artifact — a `sessionRecap` can only be created in the
   same transaction as its `session` (`createSessionAndRecap`), and 8 recaps
   plus a valid `sessionId` I read earlier prove sessions exist. Treat these
   four counts as "present, ≥1", not exact. The counts that matter for the
   forensic — the **orphan tables = 0** and the small single-line tables
   (practitioners/clients/users/authAccounts/waitlist) — are reliable.
2. **Identity of the stray auth account** (§5) — not isolated, because doing so
   means dumping auth emails/secrets, which I won't in read-only mode. Moot
   under every §7 option.
3. **Orphan-table indexes** — the orphan tables almost certainly still carry
   Codex's indexes (`prospects.by_practitioner`, etc.); my `function-spec`
   index-name parse didn't cleanly extract them to confirm individually. This
   doesn't change anything: the tables are empty and unreachable, indexes and
   all. Deleting the tables (option ①) removes their indexes with them.
4. **Production state** — confirmed by evidence and the handoff docs, **not**
   by direct query, by deliberate choice (§6). Available on approval.
5. **Whether Codex retains any other access to dev** — I can only observe the
   deployment's current contents, not Codex's credentials/config. The docs say
   Codex has committed to never touching Claude-owned Convex again and has
   moved to its own Supabase project; I cannot technically enforce or verify
   that boundary from here. If you want hard isolation, rotating the dev
   deploy key would guarantee it (config change → your call).

---

## 9 · Bottom line

- Your V1 (code, deployed functions, deployed schema) is **intact and live on
  dev.** Codex's overlapping implementation was overwritten by your later push
  and leaves behind only 3 empty, inert tables.
- No data lost; no Codex rows survive; production untouched; your repo
  untouched.
- Cleanest known-good state = **option ① (drop 3 empty orphan tables)** or
  **② (do nothing — they're harmless).** Full reset is safe but unnecessary.
- **No changes made. Awaiting your approval on the fix approach before I touch
  dev.** On approval, I resume the V1 wrap-up (TEST-REPORT.md, DEMO-SCRIPT.md,
  DECISIONS.md, preview URL).
