// Validation feedback affordance: one tap → short comment → stored here.
// Prompts invite reactions about confidence, clarity, and time saved —
// the founder reads these rows directly during the 17-tester phase.

import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { requirePractitioner } from "./authz";
import { INPUT_CAPS, capLength } from "./aiConfig";

export const submit = mutation({
  args: {
    screen: v.string(),
    comment: v.string(),
  },
  handler: async (ctx, { screen, comment }) => {
    const practitioner = await requirePractitioner(ctx);
    const clean = comment.trim();
    if (!clean) throw new Error("Please write a short note first.");
    await ctx.db.insert("feedbackNotes", {
      practitionerId: practitioner._id,
      screen: capLength(screen.trim(), 100),
      comment: capLength(clean, INPUT_CAPS.feedback),
      createdAt: Date.now(),
    });
    return { ok: true as const };
  },
});
