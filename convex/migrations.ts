// Episode-spine migration (BRIEF locked decision 6).
//
// Backfills a "General" episode per client for any sessions, sessionRecaps,
// prepBriefs, or intakeForms rows that predate the required-episodeId schema.
// Run ONCE per deployment via:
//   npx convex run migrations:backfillEpisodeSpine
// then flip episodeId to required in schema.ts and push again.
//
// Idempotent: re-running finds nothing to patch.

import { internalMutation } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";

export const backfillEpisodeSpine = internalMutation({
  args: {},
  handler: async (ctx) => {
    const counts = {
      sessions: 0,
      sessionRecaps: 0,
      prepBriefs: 0,
      intakeForms: 0,
      generalEpisodesCreated: 0,
    };

    // Cache of clientId -> fallback episode id, creating "General" episodes
    // lazily only for clients that actually have orphaned rows.
    const fallback = new Map<Id<"clients">, Id<"episodes">>();

    async function fallbackEpisodeFor(
      clientId: Id<"clients">
    ): Promise<Id<"episodes"> | null> {
      const cached = fallback.get(clientId);
      if (cached) return cached;

      const client = await ctx.db.get(clientId);
      if (!client) return null; // orphaned row; leave for manual review

      // Prefer the client's oldest episode as the historical home.
      const episodes = await ctx.db
        .query("episodes")
        .withIndex("by_client", (q) => q.eq("clientId", clientId))
        .collect();
      episodes.sort((a, b) => a.createdAt - b.createdAt);
      let episodeId = episodes[0]?._id ?? null;

      if (!episodeId) {
        episodeId = await ctx.db.insert("episodes", {
          clientId,
          practitionerId: client.practitionerId,
          episodeTitle: "General",
          presentingIssue: client.presentingIssue || "General",
          status: "active",
          createdAt: client.createdAt,
        });
        counts.generalEpisodesCreated++;
      }
      fallback.set(clientId, episodeId);
      return episodeId;
    }

    async function patchTable(
      table: "sessions" | "sessionRecaps" | "prepBriefs" | "intakeForms"
    ) {
      const rows = (await ctx.db.query(table).collect()) as Array<
        Doc<"sessions" | "sessionRecaps" | "prepBriefs" | "intakeForms">
      >;
      for (const row of rows) {
        if (row.episodeId) continue;
        const episodeId = await fallbackEpisodeFor(row.clientId);
        if (!episodeId) continue;
        await ctx.db.patch(row._id, { episodeId });
        counts[table]++;
      }
    }

    await patchTable("sessions");
    await patchTable("sessionRecaps");
    await patchTable("prepBriefs");
    await patchTable("intakeForms");

    return counts;
  },
});

// Backfills deskItems for recaps that predate the desk. A recap whose email
// was already sent was implicitly approved by the old modal flow; anything
// unsent surfaces as pending so the practitioner reviews it at the desk.
// Idempotent. Run once:
//   npx convex run migrations:backfillDeskItems
export const backfillDeskItems = internalMutation({
  args: {},
  handler: async (ctx) => {
    const counts = { approved: 0, pending: 0, skipped: 0 };
    const recaps = await ctx.db.query("sessionRecaps").collect();
    for (const recap of recaps) {
      const existing = await ctx.db
        .query("deskItems")
        .withIndex("by_recap", (q) => q.eq("recapId", recap._id))
        .first();
      if (existing) {
        counts.skipped++;
        continue;
      }
      const wasSent = recap.emailSent === true || recap.emailStatus === "sent";
      await ctx.db.insert("deskItems", {
        practitionerId: recap.practitionerId,
        clientId: recap.clientId,
        episodeId: recap.episodeId,
        kind: "recap_email",
        recapId: recap._id,
        status: wasSent ? "approved" : "pending",
        createdAt: recap.createdAt,
        resolvedAt: wasSent ? recap.emailSentAt ?? recap.createdAt : undefined,
      });
      if (wasSent) counts.approved++;
      else counts.pending++;
    }
    return counts;
  },
});
