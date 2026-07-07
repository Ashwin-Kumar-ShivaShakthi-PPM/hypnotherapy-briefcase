// The journey read model (BRIEF locked decision 7).
//
// ONE assembly of episode → intake → sessions → recaps → next focus,
// projected two ways by audience:
//   - practitioner: everything (signals, notes, prep, drafts)
//   - client: a HARD ALLOWLIST of practitioner-approved artifacts only.
//
// THE data boundary of the product. The client projection maps every field
// explicitly — it never spreads a document — and only includes recap content
// whose desk item was APPROVED by the practitioner. Engagement signals,
// practitioner notes, prep briefs, transcripts, drafts and intake never
// cross to the client side.

import { query } from "./_generated/server";
import { v } from "convex/values";
import {
  getPractitioner,
  requireOwnedClient,
  getClientForUser,
} from "./authz";
import type { Doc, Id } from "./_generated/dataModel";

// ——— practitioner projection ———

export const forPractitioner = query({
  args: { clientId: v.id("clients") },
  handler: async (ctx, { clientId }) => {
    const practitioner = await getPractitioner(ctx);
    if (!practitioner) return null;
    let client: Doc<"clients">;
    try {
      client = await requireOwnedClient(ctx, practitioner, clientId);
    } catch {
      return null;
    }

    const episodes = await ctx.db
      .query("episodes")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .collect();
    episodes.sort((a, b) => b.createdAt - a.createdAt);

    const now = Date.now();

    const episodeArcs = await Promise.all(
      episodes.map(async (ep) => {
        const intake = await ctx.db
          .query("intakeForms")
          .withIndex("by_episode", (q) => q.eq("episodeId", ep._id))
          .first();

        const sessions = await ctx.db
          .query("sessions")
          .withIndex("by_episode", (q) => q.eq("episodeId", ep._id))
          .collect();
        sessions.sort((a, b) => a.sessionDate - b.sessionDate);

        const recaps = await ctx.db
          .query("sessionRecaps")
          .withIndex("by_episode", (q) => q.eq("episodeId", ep._id))
          .collect();
        const recapBySession = new Map<Id<"sessions">, Doc<"sessionRecaps">>();
        for (const r of recaps) recapBySession.set(r.sessionId, r);

        const deskByRecap = new Map<Id<"sessionRecaps">, string>();
        for (const r of recaps) {
          const item = await ctx.db
            .query("deskItems")
            .withIndex("by_recap", (q) => q.eq("recapId", r._id))
            .first();
          if (item) deskByRecap.set(r._id, item.status);
        }

        const preps = await ctx.db
          .query("prepBriefs")
          .withIndex("by_episode", (q) => q.eq("episodeId", ep._id))
          .collect();
        preps.sort((a, b) => b.createdAt - a.createdAt);

        const appts = await ctx.db
          .query("appointments")
          .withIndex("by_client", (q) => q.eq("clientId", clientId))
          .collect();
        const upcoming = appts
          .filter(
            (a) =>
              a.episodeId === ep._id &&
              a.status === "upcoming" &&
              a.scheduledFor > now - 1000 * 60 * 60 * 2
          )
          .sort((a, b) => a.scheduledFor - b.scheduledFor)[0];

        const latestRecap =
          recaps.length > 0
            ? recaps.reduce((a, b) => (a.createdAt > b.createdAt ? a : b))
            : null;

        return {
          _id: ep._id,
          episodeTitle: ep.episodeTitle,
          presentingIssue: ep.presentingIssue,
          status: ep.status,
          createdAt: ep.createdAt,
          closedAt: ep.closedAt ?? null,
          intake: intake
            ? {
                whatBringsYou: intake.whatBringsYou,
                successOutcome: intake.successOutcome,
                previousTherapy: intake.previousTherapy,
                previousTherapyDescription:
                  intake.previousTherapyDescription ?? null,
                stressLevel: intake.stressLevel,
                additionalContext: intake.additionalContext ?? null,
                aiSummary: intake.aiSummary ?? null,
                completedAt: intake.completedAt,
              }
            : null,
          sessions: sessions.map((s) => {
            const r = recapBySession.get(s._id) ?? null;
            return {
              _id: s._id,
              sessionNumber: s.sessionNumber,
              sessionDate: s.sessionDate,
              recap: r
                ? {
                    _id: r._id,
                    okrObjective: r.okrObjective,
                    okrKeyResults: r.okrKeyResults,
                    transformationDelta: r.transformationDelta,
                    outcomesToExpect: r.outcomesToExpect,
                    actionItems: r.actionItems,
                    nextFocus: r.nextFocus,
                    engagementSignal: r.engagementSignal,
                    engagementSignalEvidence: r.engagementSignalEvidence,
                    practitionerNote: r.practitionerNote,
                    deskStatus: deskByRecap.get(r._id) ?? "pending",
                    emailStatus: r.emailStatus ?? null,
                    createdAt: r.createdAt,
                  }
                : null,
            };
          }),
          latestPrep: preps[0]
            ? {
                _id: preps[0]._id,
                recommendedFocus: preps[0].recommendedFocus,
                situationalStatus: preps[0].situationalStatus,
                unfinishedBusiness: preps[0].unfinishedBusiness,
                actionStepIntelligence: preps[0].actionStepIntelligence,
                coreJtbd: preps[0].coreJtbd,
                scheduledFor: preps[0].scheduledFor,
                createdAt: preps[0].createdAt,
              }
            : null,
          nextAppointment: upcoming
            ? { _id: upcoming._id, scheduledFor: upcoming.scheduledFor }
            : null,
          nextFocus: latestRecap?.nextFocus ?? null,
          engagementSignal: latestRecap?.engagementSignal ?? null,
        };
      })
    );

    return {
      client: {
        _id: client._id,
        name: client.name,
        email: client.email,
        inviteCode: client.inviteCode,
        sessionCount: client.sessionCount,
        createdAt: client.createdAt,
      },
      episodes: episodeArcs,
    };
  },
});

// ——— client projection (HARD ALLOWLIST) ———

export const forClient = query({
  args: {},
  handler: async (ctx) => {
    const client = await getClientForUser(ctx);
    if (!client) return null;

    const practitioner = await ctx.db.get(client.practitionerId);
    const now = Date.now();

    const episodes = await ctx.db
      .query("episodes")
      .withIndex("by_client", (q) => q.eq("clientId", client._id))
      .collect();
    episodes.sort((a, b) => b.createdAt - a.createdAt);

    const episodeArcs = await Promise.all(
      episodes.map(async (ep) => {
        const sessions = await ctx.db
          .query("sessions")
          .withIndex("by_episode", (q) => q.eq("episodeId", ep._id))
          .collect();
        sessions.sort((a, b) => a.sessionDate - b.sessionDate);

        const recaps = await ctx.db
          .query("sessionRecaps")
          .withIndex("by_episode", (q) => q.eq("episodeId", ep._id))
          .collect();
        const recapBySession = new Map<Id<"sessions">, Doc<"sessionRecaps">>();
        for (const r of recaps) recapBySession.set(r.sessionId, r);

        // A session's recap content is visible to the client ONLY once the
        // practitioner approved it at the desk. Pending/declined stay hidden.
        const approvedRecapIds = new Set<Id<"sessionRecaps">>();
        for (const r of recaps) {
          const item = await ctx.db
            .query("deskItems")
            .withIndex("by_recap", (q) => q.eq("recapId", r._id))
            .first();
          if (item?.status === "approved") approvedRecapIds.add(r._id);
        }

        const appts = await ctx.db
          .query("appointments")
          .withIndex("by_client", (q) => q.eq("clientId", client._id))
          .collect();
        const upcoming = appts
          .filter(
            (a) =>
              a.episodeId === ep._id &&
              a.status === "upcoming" &&
              a.scheduledFor > now - 1000 * 60 * 60 * 2
          )
          .sort((a, b) => a.scheduledFor - b.scheduledFor)[0];

        // EXPLICIT allowlist. Never spread recap/session docs here.
        const entries = sessions
          .map((s) => {
            const r = recapBySession.get(s._id);
            if (!r || !approvedRecapIds.has(r._id)) return null;
            return {
              sessionNumber: s.sessionNumber,
              sessionDate: s.sessionDate,
              transformationDelta: r.transformationDelta,
              outcomesToExpect: r.outcomesToExpect,
              actionItems: r.actionItems.map((a) => ({
                step: a.step,
                action: a.action,
                when: a.when,
                why: a.why,
              })),
              nextFocus: r.nextFocus,
            };
          })
          .filter((e): e is NonNullable<typeof e> => e !== null);

        return {
          episodeTitle: ep.episodeTitle,
          status: ep.status,
          startedAt: ep.createdAt,
          closedAt: ep.closedAt ?? null,
          entries,
          nextSession: upcoming ? { scheduledFor: upcoming.scheduledFor } : null,
        };
      })
    );

    return {
      client: { name: client.name, sessionCount: client.sessionCount },
      practitionerName: practitioner?.name ?? "your practitioner",
      episodes: episodeArcs,
    };
  },
});
