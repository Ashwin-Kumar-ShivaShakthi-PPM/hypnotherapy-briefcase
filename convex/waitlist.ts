import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { INPUT_CAPS, capLength } from "./aiConfig";

export const addEmail = mutation({
  args: { email: v.string(), name: v.optional(v.string()) },
  handler: async (ctx, { email, name }) => {
    const normalized = email.trim().toLowerCase();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalized)) {
      throw new Error("Please enter a valid email address.");
    }

    const cleanName = capLength((name ?? "").trim(), INPUT_CAPS.shortField);

    const existing = await ctx.db
      .query("waitlist")
      .withIndex("by_email", (q) => q.eq("email", normalized))
      .first();

    if (existing) {
      // Capture the name if we didn't have one before.
      if (cleanName && !existing.name) {
        await ctx.db.patch(existing._id, { name: cleanName });
      }
      return { ok: true, alreadyOnList: true };
    }

    await ctx.db.insert("waitlist", {
      email: normalized,
      name: cleanName || undefined,
      createdAt: Date.now(),
    });

    return { ok: true, alreadyOnList: false };
  },
});
