import { query } from "./_generated/server";
import { v } from "convex/values";
import { getPractitioner } from "./authz";

// Practitioner-only. The previous version also returned the FULL recap doc
// to the client (practitionerNote, engagementSignal, email drafts included) —
// an audience leak. Clients get their journey exclusively through
// journey.forClient, which projects a hard allowlist.
export const getRecap = query({
  args: { recapId: v.id("sessionRecaps") },
  handler: async (ctx, { recapId }) => {
    const practitioner = await getPractitioner(ctx);
    if (!practitioner) return null;
    const recap = await ctx.db.get(recapId);
    if (!recap || recap.practitionerId !== practitioner._id) return null;
    return recap;
  },
});
