import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { Id } from "./_generated/dataModel";

export const listForPractitioner = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];

    const practitioner = await ctx.db
      .query("practitioners")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!practitioner) return [];

    const clients = await ctx.db
      .query("clients")
      .withIndex("by_practitioner", (q) =>
        q.eq("practitionerId", practitioner._id)
      )
      .collect();

    const now = Date.now();

    const enriched = await Promise.all(
      clients.map(async (client) => {
        const latestRecap = await ctx.db
          .query("sessionRecaps")
          .withIndex("by_client", (q) => q.eq("clientId", client._id))
          .order("desc")
          .first();

        const intake = await ctx.db
          .query("intakeForms")
          .withIndex("by_client", (q) => q.eq("clientId", client._id))
          .first();

        const upcomingPrep = await ctx.db
          .query("prepBriefs")
          .withIndex("by_client", (q) => q.eq("clientId", client._id))
          .order("desc")
          .first();

        const clientAppointments = await ctx.db
          .query("appointments")
          .withIndex("by_client", (q) => q.eq("clientId", client._id))
          .collect();
        const futureSchedules = clientAppointments
          .filter((a) => a.status === "upcoming" && a.scheduledFor > now)
          .map((a) => a.scheduledFor);
        const nextScheduledAt =
          futureSchedules.length === 0 ? null : Math.min(...futureSchedules);

        const sessionsForClient = await ctx.db
          .query("sessions")
          .withIndex("by_client", (q) => q.eq("clientId", client._id))
          .collect();
        const lastSessionAt =
          sessionsForClient.length === 0
            ? null
            : Math.max(...sessionsForClient.map((s) => s.sessionDate));

        const episodes = await ctx.db
          .query("episodes")
          .withIndex("by_client", (q) => q.eq("clientId", client._id))
          .collect();
        episodes.sort((a, b) => b.createdAt - a.createdAt);

        const status: "active" | "inactive" = episodes.some(
          (e) => e.status === "active"
        )
          ? "active"
          : "inactive";

        const episodesEnriched = await Promise.all(
          episodes.map(async (ep) => {
            const epSessions = await ctx.db
              .query("sessions")
              .withIndex("by_episode", (q) => q.eq("episodeId", ep._id))
              .collect();
            const epIntake = await ctx.db
              .query("intakeForms")
              .withIndex("by_episode", (q) => q.eq("episodeId", ep._id))
              .first();
            return {
              ...ep,
              sessionCount: epSessions.length,
              hasIntake: !!epIntake,
            };
          })
        );

        return {
          ...client,
          latestRecap,
          hasIntake: !!intake,
          upcomingPrep,
          episodes: episodesEnriched,
          status,
          lastSessionAt,
          nextScheduledAt,
          welcomeEmailStatus: client.welcomeEmailStatus ?? null,
          welcomeEmailError: client.welcomeEmailError ?? null,
        };
      })
    );

    return enriched;
  },
});

// Total-purge delete. Server-side tenant guard, then cascades all child rows
// — clinical data first, then portal-auth chain if the client claimed an
// account, then the client row last. PHI requirement: nothing left behind.
export const deleteClientCascade = mutation({
  args: { clientId: v.id("clients") },
  handler: async (ctx, { clientId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in.");

    const practitioner = await ctx.db
      .query("practitioners")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!practitioner) throw new Error("Only practitioners can delete clients.");

    const client = await ctx.db.get(clientId);
    if (!client || client.practitionerId !== practitioner._id) {
      throw new Error("Client not found.");
    }

    const clientUserId = client.userId;

    const companionMessages = await ctx.db
      .query("clientCompanionMessages")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .collect();
    for (const m of companionMessages) await ctx.db.delete(m._id);

    // redesign-2026 tables — purge before their parents.
    const deskItems = await ctx.db
      .query("deskItems")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .collect();
    for (const d of deskItems) await ctx.db.delete(d._id);

    const appointments = await ctx.db
      .query("appointments")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .collect();
    for (const a of appointments) await ctx.db.delete(a._id);

    // Usage events reference the client; scrub the linkage (they stay as
    // anonymous metering rows — they contain no client content).
    const usage = await ctx.db
      .query("usageEvents")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .collect();
    for (const u of usage) await ctx.db.patch(u._id, { clientId: undefined });

    const prepBriefs = await ctx.db
      .query("prepBriefs")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .collect();
    for (const p of prepBriefs) await ctx.db.delete(p._id);

    const intakeForms = await ctx.db
      .query("intakeForms")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .collect();
    for (const i of intakeForms) await ctx.db.delete(i._id);

    const sessionRecaps = await ctx.db
      .query("sessionRecaps")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .collect();
    for (const r of sessionRecaps) await ctx.db.delete(r._id);

    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .collect();
    for (const s of sessions) await ctx.db.delete(s._id);

    const episodes = await ctx.db
      .query("episodes")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .collect();
    for (const e of episodes) await ctx.db.delete(e._id);

    if (clientUserId) {
      const emailChangeReqs = await ctx.db
        .query("emailChangeRequests")
        .withIndex("by_user", (q) => q.eq("userId", clientUserId))
        .collect();
      for (const r of emailChangeReqs) await ctx.db.delete(r._id);

      const authSessions = await ctx.db
        .query("authSessions")
        .withIndex("userId", (q) => q.eq("userId", clientUserId))
        .collect();
      for (const sess of authSessions) {
        const refreshTokens = await ctx.db
          .query("authRefreshTokens")
          .withIndex("sessionId", (q) => q.eq("sessionId", sess._id))
          .collect();
        for (const t of refreshTokens) await ctx.db.delete(t._id);
        await ctx.db.delete(sess._id);
      }

      const authAccounts = await ctx.db
        .query("authAccounts")
        .withIndex("userIdAndProvider", (q) => q.eq("userId", clientUserId))
        .collect();
      for (const acc of authAccounts) {
        const codes = await ctx.db
          .query("authVerificationCodes")
          .withIndex("accountId", (q) => q.eq("accountId", acc._id))
          .collect();
        for (const c of codes) await ctx.db.delete(c._id);
        await ctx.db.delete(acc._id);
      }

      await ctx.db.delete(clientUserId);
    }

    await ctx.db.delete(clientId);

    return {
      ok: true as const,
      counts: {
        clientCompanionMessages: companionMessages.length,
        prepBriefs: prepBriefs.length,
        intakeForms: intakeForms.length,
        sessionRecaps: sessionRecaps.length,
        sessions: sessions.length,
        episodes: episodes.length,
        clientHadUserAccount: !!clientUserId,
      },
    };
  },
});

export const getClientForPractitioner = query({
  args: { clientId: v.id("clients") },
  handler: async (ctx, { clientId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const practitioner = await ctx.db
      .query("practitioners")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!practitioner) return null;

    const client = await ctx.db.get(clientId);
    if (!client || client.practitionerId !== practitioner._id) return null;

    const intake = await ctx.db
      .query("intakeForms")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .first();

    const recaps = await ctx.db
      .query("sessionRecaps")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .order("desc")
      .collect();

    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .order("desc")
      .collect();

    const upcomingPrep = await ctx.db
      .query("prepBriefs")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .order("desc")
      .first();

    const episodes = await ctx.db
      .query("episodes")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .collect();
    episodes.sort((a, b) => b.createdAt - a.createdAt);

    const status: "active" | "inactive" = episodes.some(
      (e) => e.status === "active"
    )
      ? "active"
      : "inactive";

    return { client, intake, recaps, sessions, upcomingPrep, episodes, status };
  },
});

function generateInviteCode() {
  // 6-digit numeric
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export const createClient = mutation({
  args: {
    name: v.string(),
    email: v.string(),
    episodeTitle: v.string(),
    presentingIssue: v.string(),
  },
  handler: async (
    ctx,
    { name, email, episodeTitle, presentingIssue }
  ): Promise<{
    clientId: Id<"clients">;
    episodeId: Id<"episodes">;
    inviteCode: string;
  }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in.");
    const practitioner = await ctx.db
      .query("practitioners")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!practitioner)
      throw new Error("Only practitioners can create client records.");

    let inviteCode = generateInviteCode();
    for (let i = 0; i < 6; i++) {
      const existing = await ctx.db
        .query("clients")
        .withIndex("by_inviteCode", (q) => q.eq("inviteCode", inviteCode))
        .first();
      if (!existing) break;
      inviteCode = generateInviteCode();
    }

    const now = Date.now();
    const cleanEpisodeTitle = episodeTitle.trim() || "Initial engagement";
    const cleanPresentingIssue = presentingIssue.trim();

    const clientId: Id<"clients"> = await ctx.db.insert("clients", {
      practitionerId: practitioner._id,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      presentingIssue: cleanPresentingIssue,
      sessionCount: 0,
      inviteCode,
      createdAt: now,
    });

    const episodeId: Id<"episodes"> = await ctx.db.insert("episodes", {
      clientId,
      practitionerId: practitioner._id,
      episodeTitle: cleanEpisodeTitle,
      presentingIssue: cleanPresentingIssue,
      status: "active",
      createdAt: now,
    });

    return { clientId, episodeId, inviteCode };
  },
});

export const updateClient = mutation({
  args: {
    clientId: v.id("clients"),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    presentingIssue: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not signed in.");
    const practitioner = await ctx.db
      .query("practitioners")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!practitioner) throw new Error("Only practitioners can edit clients.");
    const client = await ctx.db.get(args.clientId);
    if (!client || client.practitionerId !== practitioner._id) {
      throw new Error("Client not found.");
    }
    const patch: Record<string, unknown> = {};
    if (args.name !== undefined) patch.name = args.name.trim();
    if (args.email !== undefined) patch.email = args.email.trim().toLowerCase();
    if (args.presentingIssue !== undefined)
      patch.presentingIssue = args.presentingIssue.trim();
    await ctx.db.patch(args.clientId, patch);
    return { ok: true as const };
  },
});

// Read-side helper used by email actions — resolves the active episode of a
// client. Separate because actions need to pass IDs around, not auth.
export const getEpisodeForEmail = query({
  args: { episodeId: v.id("episodes") },
  handler: async (ctx, { episodeId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const practitioner = await ctx.db
      .query("practitioners")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (!practitioner) return null;

    const ep = await ctx.db.get(episodeId);
    if (!ep || ep.practitionerId !== practitioner._id) return null;
    const client = await ctx.db.get(ep.clientId);
    if (!client) return null;
    return {
      clientName: client.name,
      clientEmail: client.email,
      inviteCode: client.inviteCode,
      episodeTitle: ep.episodeTitle,
      presentingIssue: ep.presentingIssue,
      practitionerName: practitioner.name,
    };
  },
});
