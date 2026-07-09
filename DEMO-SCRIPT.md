# DEMO-SCRIPT — The Hypnotherapy Briefcase (V1)

The 5-minute walkthrough you'd give one of the 17. Written for **you** first —
so you can validate on your iPhone — then reusable, close to verbatim, for a
tester.

Every beat maps to one link in the value chain the 17 are here to judge:

> **information transparency → informed decisioning → operational efficiency → practice growth**

The feeling to carry the whole way through, because it's what actually converts
a hesitant solo practitioner: *"I stayed in control the entire time, and the
product did the work I dread."*

**Preview URL:** https://briefcase-wa-git-4ac882-ashwin-kumar-shivashakthi-ppms-projects.vercel.app
(stable link — it auto-updates to the latest `redesign-2026` build every time I
redeploy, so you re-test at the same URL after each fix.)
**Runs against:** dev data only. Private, behind login. Not shared with the 17
until you say so.

**First-open note (this is intentional):** the very first time you open the URL
you'll hit a **Vercel sign-in page** — that's Deployment Protection keeping the
preview private to you. Sign in with your Vercel account (the same one on this
machine) and it lets you through to the app. This gate is *why* the preview is
not public; see the note at the end about turning it off when you're ready to
share with the 17.

---

## Part 0 — Install it like a real app (iPhone, ~60 seconds)

Do this first; it's also step 1 for the 17 later. **iOS Safari only** (Chrome on
iOS can't install PWAs).

1. Open the preview URL above in **Safari** on your iPhone.
2. Tap the **Share** icon (the square with an upward arrow, bottom center).
3. Scroll down, tap **Add to Home Screen**.
4. The name (**Briefcase**) and icon appear — tap **Add** (top right).
5. Close Safari. Tap the **Briefcase** icon on your home screen.
6. It opens **full-screen, no browser chrome** — standalone app mode. That's
   the PWA. (If you go offline and reopen, you get a calm "You're offline"
   page rather than a broken screen — the offline shell.)

You're now holding it the way a practitioner would between sessions.

---

## The 5-minute walkthrough

Sign in (or sign up fresh — 20 seconds, name + email + password). You land on
**the desk**. Narrate as you go:

### Beat 1 — "Everything about a client, in one place." → INFORMATION TRANSPARENCY
Tap **Clients**, open a client (or add one: **+ New client** — name, email, one
line about what they're working on). You're looking at their **journey**: the
episode (the challenge you're working on together), the intake in their own
words, and — once there are sessions — a timeline running down the page with the
shift from each session pulled out in large type.

> Say: *"This is everything I know about this client, as one story — not
> scattered across notes, a calendar, and my memory. In one glance I can see
> where we started and where we are."*

**Why it lands:** the practitioner's #1 pain is that a client's history lives in
their head and three apps. Seeing it as one legible arc is the first relief.

### Beat 2 — "Turn a session into intelligence." → OPERATIONAL EFFICIENCY
On the client, tap **+ Session**. Paste the session transcript or just type your
notes (even a paragraph works), and tap **Generate recap (1 credit)**.

Wait ~15–30 seconds. Behind that one tap, the AI reads *this episode's* history
and the client's intake and produces: a session recap, a warm follow-up email
drafted in your voice, what the client may notice in the days ahead, the actions
between sessions, and the focus for next time.

> Say: *"The 3–4 hours a week I lose to writing up sessions and follow-ups — the
> product just did it. From my rough notes."*

**Why it lands:** this is the time-saved promise made concrete. It's the moment a
skeptic leans in.

### Beat 3 — "Nothing goes out without me." → INFORMED DECISIONING (the trust beat)
The recap didn't send. It landed on **the desk** as a slip waiting for your
sign-off. Go to **Desk**, tap the slip. Read the drafted email. **Edit** a line
if you want. Then either **Approve & send** — or **Decline**, and it never
reaches the client.

> Say: *"The AI drafts. I decide. Nothing — not one word — reaches my client
> until I've read it and approved it. It's my practice; it's my voice; I'm never
> not in control."*

**Why it lands — spend the most time here.** A hesitant practitioner's real fear
isn't "will the AI save me time," it's "will it embarrass me / say something
wrong to a vulnerable client in my name." The desk is the answer to that fear,
made physical. This beat is what converts *interested* into *confident*. Let them
feel the approve-and-clear.

### Beat 4 — "The client sees their own transformation." → PRACTICE GROWTH
After you approve, the client gets that follow-up by email — and, if they have a
portal login, the approved recap appears in **their** journey: the transformation
you noticed, what to expect, the steps you agreed. Only what you approved. None
of your private notes, signals, or prep.

> Say: *"My client doesn't just leave and forget. Between sessions they can see
> the progress we're making together — in a calm, private space. That's what
> keeps someone in the work, and it's what makes them refer a friend."*

**Why it lands:** retention and referrals are how a solo practice grows. Visible
transformation is the engine. This closes the loop from "saves me time" to
"grows my practice."

### Beat 5 (optional, 20s) — "Prep before you walk in."
Back on the desk, if there's an upcoming session, tap **Prep me** — a brief
grounded in where you left off, so you step into the next session already
oriented. The calendar (**Calendar** tab) shows the week ahead as a simple
ledger.

> Say: *"Ninety seconds before a session, I know exactly where we are and what to
> focus on."*

---

## Tell me what you feel, the moment you feel it

On every screen there's a small **Feedback** button (above the tab bar). Tap it
any time something feels great, confusing, or slow, and leave one line. It comes
straight to me. The prompts ask about **confidence, clarity, and time saved** —
not bugs. (I've already settled the bugs; your job is to tell me whether this
makes a hesitant practitioner *confident*.)

Good things to react to as you test:
- Did the desk make you feel *in control* or *watched over*?
- Was the client's journey something you'd be *proud* to have them see?
- Where did it feel like it saved you real time — and where did it get in the way?

---

## The value chain, one line each (for your own reference)

| Beat | Screen | Value-chain link |
|---|---|---|
| 1 | Client journey | Information transparency |
| 2 | + Session → recap | Operational efficiency |
| 3 | The desk → approve | Informed decisioning (trust) |
| 4 | Client portal | Practice growth (retention/referral) |
| 5 | Prep / calendar | Operational efficiency |

---

## Sharing with the 17 later — the one setting to change
The preview is currently behind **Vercel Deployment Protection** (Vercel
Authentication). That's correct for *your* validation — only someone signed into
your Vercel account can open it, so it's genuinely private. But it means the 17
**cannot** open it while Protection is on (they're not on your Vercel account).
When you're ready to share, the change is: Vercel dashboard → Project
**briefcase-waitlist** → **Settings → Deployment Protection** → turn off *Vercel
Authentication* for Preview (or add a shareable Protection Bypass). I have **not**
changed this — it stays as-is until you decide. Do it only when you've validated
on your iPhone and given the explicit go.

## Notes for when you hand this to the 17 (later, on your go)
- Everything above works verbatim for a tester **except** they'll sign up fresh
  and add their own (test) client rather than using yours.
- Each tester gets 10 AI credits/month on the free tier — plenty to feel the
  loop. If someone hits the cap, that's the product working, not a failure.
- Remind them: this is a private preview of *their* future back office — real
  client data is fine to use only if they're comfortable; otherwise a made-up
  client demonstrates the same value.
