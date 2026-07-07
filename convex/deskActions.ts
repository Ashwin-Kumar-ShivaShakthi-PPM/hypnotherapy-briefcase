"use node";

// Approve-and-send: the ONLY code path that emails a client a recap.
// Runs as an action because it talks to Resend. Authorization mirrors the
// codebase pattern (getAuthUserId → practitioner → ownership) before any send.

import { action } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { getAuthUserId } from "@convex-dev/auth/server";
import { Resend } from "resend";
import {
  buildEmailShell,
  htmlToPlainText,
  normalizeBodyHtml,
} from "../lib/emailHtml";

export const approveAndSend = action({
  args: {
    deskItemId: v.id("deskItems"),
    subject: v.string(),
    body: v.string(),
  },
  handler: async (
    ctx,
    { deskItemId, subject, body }
  ): Promise<{ ok: boolean; to: string }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in.");

    const practitioner = await ctx.runQuery(
      internal.sessionInternal.getPractitionerForUser,
      { userId }
    );
    if (!practitioner) throw new Error("Only practitioners can approve.");

    const ctxData = await ctx.runQuery(internal.desk.getItemWithContext, {
      deskItemId,
    });
    if (!ctxData || !ctxData.recap || !ctxData.client) {
      throw new Error("We couldn't find that item.");
    }
    if (ctxData.item.practitionerId !== practitioner._id) {
      throw new Error("Item not found.");
    }
    if (ctxData.item.status !== "pending") {
      throw new Error("This item has already been resolved.");
    }

    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.FROM_EMAIL;
    if (!apiKey || !fromEmail) {
      throw new Error(
        "Email service isn't ready yet — your session has been saved."
      );
    }

    const resend = new Resend(apiKey);
    const bodyHtml = normalizeBodyHtml(body);
    const html = buildEmailShell({
      subject,
      bodyHtml,
      practitionerName: practitioner.name || "Your practitioner",
    });
    const text = htmlToPlainText(bodyHtml);

    // Persist the practitioner's edits first, then mark an attempt.
    await ctx.runMutation(internal.sessionInternal.updateRecapEmail, {
      recapId: ctxData.recap._id,
      subject,
      body,
    });
    await ctx.runMutation(internal.emailStatus.markRecapEmailAttempt, {
      recapId: ctxData.recap._id,
    });

    let rejectionMessage: string | null = null;
    try {
      const response = await resend.emails.send({
        from: fromEmail,
        to: ctxData.client.email,
        subject,
        html,
        text,
      });
      if (response.error) {
        rejectionMessage =
          response.error.message ||
          `Resend ${response.error.name ?? "validation_error"}.`;
        console.error(
          `[desk.approveAndSend] Resend rejected: ${response.error.name} — ${response.error.message}`
        );
      } else if (!response.data?.id) {
        rejectionMessage = "Resend returned no message id.";
      }
    } catch (err) {
      rejectionMessage =
        err instanceof Error
          ? err.message
          : "We couldn't reach the email service.";
      console.error(`[desk.approveAndSend] Resend threw:`, err);
    }

    if (rejectionMessage) {
      await ctx.runMutation(internal.emailStatus.recordRecapEmail, {
        recapId: ctxData.recap._id,
        status: "failed",
        error: rejectionMessage,
      });
      // The item stays PENDING so it can be retried from the desk.
      throw new Error(
        `We couldn't send the email — ${rejectionMessage}. The draft is still on your desk; please try again.`
      );
    }

    await ctx.runMutation(internal.emailStatus.recordRecapEmail, {
      recapId: ctxData.recap._id,
      status: "sent",
    });
    await ctx.runMutation(internal.desk.markResolved, {
      deskItemId,
      status: "approved",
    });

    return { ok: true, to: ctxData.client.email };
  },
});
