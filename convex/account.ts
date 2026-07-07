// Account management: name change (simple) and the db-side plumbing for
// verify-before-switch email change (accountActions.ts holds the node
// actions that generate/verify codes and send email).

import {
  internalMutation,
  internalQuery,
  mutation,
} from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { requirePractitioner } from "./authz";
import { INPUT_CAPS, capLength } from "./aiConfig";

export const updateName = mutation({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    const practitioner = await requirePractitioner(ctx);
    const clean = capLength(name.trim(), INPUT_CAPS.shortField);
    if (!clean) throw new Error("Please enter a name.");
    await ctx.db.patch(practitioner._id, { name: clean });
    const user = await ctx.db.get(practitioner.userId);
    if (user) await ctx.db.patch(practitioner.userId, { name: clean });
    return { ok: true as const };
  },
});

// ——— internal: email-change request lifecycle ———

export const emailInUse = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const normalized = email.trim().toLowerCase();
    // The login identifier lives on authAccounts.providerAccountId.
    const account = await ctx.db
      .query("authAccounts")
      .withIndex("providerAndAccountId", (q) =>
        q.eq("provider", "password").eq("providerAccountId", normalized)
      )
      .first();
    return !!account;
  },
});

export const storeEmailChangeRequest = internalMutation({
  args: {
    userId: v.id("users"),
    newEmail: v.string(),
    codeHash: v.string(),
    expiresAt: v.number(),
  },
  handler: async (ctx, { userId, newEmail, codeHash, expiresAt }) => {
    // One active request per user — replace any previous.
    const previous = await ctx.db
      .query("emailChangeRequests")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    for (const p of previous) await ctx.db.delete(p._id);

    await ctx.db.insert("emailChangeRequests", {
      userId,
      newEmail,
      codeHash,
      expiresAt,
      attempts: 0,
      createdAt: Date.now(),
    });
  },
});

export const getEmailChangeRequest = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    return await ctx.db
      .query("emailChangeRequests")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
  },
});

export const bumpEmailChangeAttempts = internalMutation({
  args: { requestId: v.id("emailChangeRequests") },
  handler: async (ctx, { requestId }) => {
    const req = await ctx.db.get(requestId);
    if (req) await ctx.db.patch(requestId, { attempts: req.attempts + 1 });
  },
});

// Applies a VERIFIED email change atomically: marks the request used,
// updates users.email, the profile row, and the password-provider login
// identifier. Caller (accountActions.confirmEmailChange) verifies the code.
export const applyEmailChange = internalMutation({
  args: { requestId: v.id("emailChangeRequests") },
  handler: async (ctx, { requestId }) => {
    const req = await ctx.db.get(requestId);
    if (!req || req.usedAt) throw new Error("Request no longer valid.");
    if (req.expiresAt < Date.now()) throw new Error("Code expired.");

    const normalized = req.newEmail.trim().toLowerCase();

    // Fail closed if the address was claimed since the request was made.
    const taken = await ctx.db
      .query("authAccounts")
      .withIndex("providerAndAccountId", (q) =>
        q.eq("provider", "password").eq("providerAccountId", normalized)
      )
      .first();
    if (taken && taken.userId !== req.userId) {
      throw new Error("That email is already in use.");
    }

    await ctx.db.patch(requestId, { usedAt: Date.now() });

    const user = await ctx.db.get(req.userId);
    if (user) await ctx.db.patch(req.userId, { email: normalized });

    const practitioner = await ctx.db
      .query("practitioners")
      .withIndex("by_userId", (q) => q.eq("userId", req.userId))
      .first();
    if (practitioner) {
      await ctx.db.patch(practitioner._id, { email: normalized });
    }

    const client = await ctx.db
      .query("clients")
      .withIndex("by_userId", (q) => q.eq("userId", req.userId))
      .first();
    if (client) await ctx.db.patch(client._id, { email: normalized });

    // Switch the login identifier last.
    const accounts = await ctx.db
      .query("authAccounts")
      .withIndex("userIdAndProvider", (q) =>
        q.eq("userId", req.userId).eq("provider", "password")
      )
      .collect();
    for (const account of accounts) {
      await ctx.db.patch(account._id, { providerAccountId: normalized });
    }

    return { ok: true as const, email: normalized };
  },
});

// Small helper for the settings screen.
import { query } from "./_generated/server";

export const pendingEmailChange = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const req = await ctx.db
      .query("emailChangeRequests")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (!req || req.usedAt || req.expiresAt < Date.now()) return null;
    return { newEmail: req.newEmail, expiresAt: req.expiresAt };
  },
});
