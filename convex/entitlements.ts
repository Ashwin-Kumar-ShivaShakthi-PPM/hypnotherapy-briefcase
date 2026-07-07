// Entitlements + usage metering substrate (BRIEF phase 1).
//
// Tier is "free" for everyone in v1; the seam exists so paid tiers are a
// data change, not a rewrite. The AI-credit cap is enforced SERVER-SIDE at
// the boundary: reserveCredit is a mutation, so the count-check + insert is
// one serializable transaction — two concurrent AI actions cannot both pass
// an exhausted cap.

import { internalMutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getPractitioner } from "./authz";
import { FREE_MONTHLY_AI_CREDITS, monthKey } from "./aiConfig";

// ——— public: credit status for the UI ———

export const creditStatus = query({
  args: {},
  handler: async (ctx) => {
    const practitioner = await getPractitioner(ctx);
    if (!practitioner) return null;

    const key = monthKey();
    const events = await ctx.db
      .query("usageEvents")
      .withIndex("by_practitioner_month", (q) =>
        q.eq("practitionerId", practitioner._id).eq("monthKey", key)
      )
      .collect();

    const cap = FREE_MONTHLY_AI_CREDITS;
    const used = events.length;

    // First day of next UTC month.
    const now = new Date();
    const resetsOn = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() + 1,
      1
    );

    return {
      tier: "free" as const,
      cap,
      used,
      remaining: Math.max(0, cap - used),
      resetsOn,
    };
  },
});

// ——— internal: reserve / refund (called from AI actions) ———

export const reserveCredit = internalMutation({
  args: {
    practitionerId: v.id("practitioners"),
    kind: v.union(v.literal("recap"), v.literal("prep")),
    clientId: v.optional(v.id("clients")),
  },
  handler: async (ctx, { practitionerId, kind, clientId }) => {
    const key = monthKey();
    const events = await ctx.db
      .query("usageEvents")
      .withIndex("by_practitioner_month", (q) =>
        q.eq("practitionerId", practitionerId).eq("monthKey", key)
      )
      .collect();

    if (events.length >= FREE_MONTHLY_AI_CREDITS) {
      return {
        ok: false as const,
        used: events.length,
        cap: FREE_MONTHLY_AI_CREDITS,
      };
    }

    const eventId = await ctx.db.insert("usageEvents", {
      practitionerId,
      kind,
      clientId,
      monthKey: key,
      createdAt: Date.now(),
    });

    return {
      ok: true as const,
      eventId,
      used: events.length + 1,
      cap: FREE_MONTHLY_AI_CREDITS,
    };
  },
});

// If the AI call fails after a credit was reserved, give it back.
export const refundCredit = internalMutation({
  args: { eventId: v.id("usageEvents") },
  handler: async (ctx, { eventId }) => {
    const event = await ctx.db.get(eventId);
    if (event) await ctx.db.delete(eventId);
  },
});

