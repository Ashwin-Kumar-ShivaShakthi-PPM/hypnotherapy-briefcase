"use node";

// Email change, verify-before-switch (launch-blocking fix).
// A 6-digit code goes to the NEW address; nothing changes until the code is
// confirmed. Codes are stored hashed, expire in 15 minutes, allow 5 attempts,
// and are single-use (applyEmailChange marks usedAt inside the transaction).

import { action } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { getAuthUserId } from "@convex-dev/auth/server";
import { createHash, randomInt } from "crypto";

function hashCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

export const requestEmailChange = action({
  args: { newEmail: v.string() },
  handler: async (ctx, { newEmail }): Promise<{ ok: boolean }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in.");

    const normalized = newEmail.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalized)) {
      throw new Error("Please enter a valid email address.");
    }

    const inUse = await ctx.runQuery(internal.account.emailInUse, {
      email: normalized,
    });
    if (inUse) {
      throw new Error("That email is already in use on another account.");
    }

    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.FROM_EMAIL;
    if (!apiKey || !fromEmail) {
      throw new Error("Email service isn't configured yet.");
    }

    const code = String(randomInt(100000, 1000000)); // 6 digits
    await ctx.runMutation(internal.account.storeEmailChangeRequest, {
      userId,
      newEmail: normalized,
      codeHash: hashCode(code),
      expiresAt: Date.now() + 15 * 60 * 1000,
    });

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [normalized],
        subject: "Confirm your new Briefcase email",
        text:
          `Your confirmation code is: ${code}\n\n` +
          "Enter it in Settings to switch your Briefcase account to this " +
          "address. It expires in 15 minutes. If this wasn't you, ignore " +
          "this email — nothing changes without the code.\n\n" +
          "— The Hypnotherapy Briefcase",
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error(
        `[requestEmailChange] Resend rejected (${res.status}): ${body.slice(0, 300)}`
      );
      throw new Error("We couldn't send the confirmation code. Try again.");
    }

    return { ok: true };
  },
});

export const confirmEmailChange = action({
  args: { code: v.string() },
  handler: async (
    ctx,
    { code }
  ): Promise<{ ok: boolean; email: string }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in.");

    const req = await ctx.runQuery(internal.account.getEmailChangeRequest, {
      userId,
    });
    if (!req || req.usedAt) {
      throw new Error("No pending email change. Request a new code.");
    }
    if (req.expiresAt < Date.now()) {
      throw new Error("That code has expired. Request a new one.");
    }
    if (req.attempts >= 5) {
      throw new Error("Too many attempts. Request a new code.");
    }

    if (hashCode(code.trim()) !== req.codeHash) {
      await ctx.runMutation(internal.account.bumpEmailChangeAttempts, {
        requestId: req._id,
      });
      throw new Error("That code didn't match. Please check and try again.");
    }

    const result = await ctx.runMutation(internal.account.applyEmailChange, {
      requestId: req._id,
    });
    return { ok: true, email: result.email };
  },
});
