// The desk (BRIEF locked decision 1): the single unified approval surface.
// v1 carries one kind — recap follow-up emails. Every agent output that
// would reach a client becomes a deskItem and stays pending until the
// practitioner approves, edits, or declines it. There is NO other send path.

import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getPractitioner, requirePractitioner } from "./authz";

// Pending items, enriched for one-glance review on a phone.
export const pending = query({
  args: {},
  handler: async (ctx) => {
    const practitioner = await getPractitioner(ctx);
    if (!practitioner) return [];

    const items = await ctx.db
      .query("deskItems")
      .withIndex("by_practitioner_status", (q) =>
        q.eq("practitionerId", practitioner._id).eq("status", "pending")
      )
      .collect();
    items.sort((a, b) => a.createdAt - b.createdAt);

    return await Promise.all(
      items.map(async (item) => {
        const client = await ctx.db.get(item.clientId);
        const episode = item.episodeId
          ? await ctx.db.get(item.episodeId)
          : null;
        const recap = await ctx.db.get(item.recapId);
        return {
          _id: item._id,
          kind: item.kind,
          createdAt: item.createdAt,
          clientId: item.clientId,
          clientName: client?.name ?? "Client",
          clientEmail: client?.email ?? "",
          episodeTitle: episode?.episodeTitle ?? "",
          recap: recap
            ? {
                _id: recap._id,
                draftEmailSubject: recap.draftEmailSubject,
                draftEmailBody: recap.draftEmailBody,
                transformationDelta: recap.transformationDelta,
                nextFocus: recap.nextFocus,
                engagementSignal: recap.engagementSignal,
                createdAt: recap.createdAt,
              }
            : null,
        };
      })
    );
  },
});

export const decline = mutation({
  args: { deskItemId: v.id("deskItems") },
  handler: async (ctx, { deskItemId }) => {
    const practitioner = await requirePractitioner(ctx);
    const item = await ctx.db.get(deskItemId);
    if (!item || item.practitionerId !== practitioner._id) {
      throw new Error("Item not found.");
    }
    if (item.status !== "pending") {
      throw new Error("This item has already been resolved.");
    }
    await ctx.db.patch(deskItemId, {
      status: "declined",
      resolvedAt: Date.now(),
    });
    return { ok: true as const };
  },
});

// ——— internal plumbing for the approve action (deskActions.ts) ———

export const getItemWithContext = internalQuery({
  args: { deskItemId: v.id("deskItems") },
  handler: async (ctx, { deskItemId }) => {
    const item = await ctx.db.get(deskItemId);
    if (!item) return null;
    const recap = await ctx.db.get(item.recapId);
    const client = await ctx.db.get(item.clientId);
    return { item, recap, client };
  },
});

export const markResolved = internalMutation({
  args: {
    deskItemId: v.id("deskItems"),
    status: v.union(v.literal("approved"), v.literal("declined")),
  },
  handler: async (ctx, { deskItemId, status }) => {
    await ctx.db.patch(deskItemId, { status, resolvedAt: Date.now() });
  },
});
