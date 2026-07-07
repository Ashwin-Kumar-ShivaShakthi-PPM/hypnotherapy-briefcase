// Calendar-lite (BRIEF phase 1): appointments table, next-session on the desk.
// No automation, no external calendar sync — that's a later tier.

import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import {
  requirePractitioner,
  requireOwnedClient,
  requireOwnedEpisode,
  getPractitioner,
} from "./authz";

export const schedule = mutation({
  args: {
    clientId: v.id("clients"),
    episodeId: v.id("episodes"),
    scheduledFor: v.number(),
  },
  handler: async (ctx, { clientId, episodeId, scheduledFor }) => {
    const practitioner = await requirePractitioner(ctx);
    await requireOwnedClient(ctx, practitioner, clientId);
    const episode = await requireOwnedEpisode(ctx, practitioner, episodeId);
    if (episode.clientId !== clientId) {
      throw new Error("Episode not found.");
    }

    const appointmentId = await ctx.db.insert("appointments", {
      clientId,
      practitionerId: practitioner._id,
      episodeId,
      scheduledFor,
      status: "upcoming",
      createdAt: Date.now(),
    });
    return { appointmentId };
  },
});

export const setStatus = mutation({
  args: {
    appointmentId: v.id("appointments"),
    status: v.union(v.literal("completed"), v.literal("cancelled")),
  },
  handler: async (ctx, { appointmentId, status }) => {
    const practitioner = await requirePractitioner(ctx);
    const appt = await ctx.db.get(appointmentId);
    if (!appt || appt.practitionerId !== practitioner._id) {
      throw new Error("Appointment not found.");
    }
    await ctx.db.patch(appointmentId, { status });
    return { ok: true as const };
  },
});

// Read a prep brief (practitioner-only), for the desk/calendar surfaces.
export const getPrepBrief = query({
  args: { briefId: v.id("prepBriefs") },
  handler: async (ctx, { briefId }) => {
    const practitioner = await getPractitioner(ctx);
    if (!practitioner) return null;
    const brief = await ctx.db.get(briefId);
    if (!brief || brief.practitionerId !== practitioner._id) return null;
    const client = await ctx.db.get(brief.clientId);
    const episode = brief.episodeId ? await ctx.db.get(brief.episodeId) : null;
    return {
      _id: brief._id,
      clientName: client?.name ?? "Client",
      episodeTitle: episode?.episodeTitle ?? "",
      scheduledFor: brief.scheduledFor,
      coreJtbd: brief.coreJtbd,
      situationalStatus: brief.situationalStatus,
      unfinishedBusiness: brief.unfinishedBusiness,
      actionStepIntelligence: brief.actionStepIntelligence,
      recommendedFocus: brief.recommendedFocus,
      createdAt: brief.createdAt,
    };
  },
});

// Upcoming appointments for the calendar screen + the desk header.
export const upcoming = query({
  args: {},
  handler: async (ctx) => {
    const practitioner = await getPractitioner(ctx);
    if (!practitioner) return [];

    const now = Date.now();
    const appts = await ctx.db
      .query("appointments")
      .withIndex("by_practitioner_time", (q) =>
        q
          .eq("practitionerId", practitioner._id)
          .gte("scheduledFor", now - 1000 * 60 * 60 * 2)
      )
      .collect();

    const active = appts
      .filter((a) => a.status === "upcoming")
      .sort((a, b) => a.scheduledFor - b.scheduledFor)
      .slice(0, 30);

    return await Promise.all(
      active.map(async (a) => {
        const client = await ctx.db.get(a.clientId);
        const episode = await ctx.db.get(a.episodeId);
        const prep = a.prepBriefId ? await ctx.db.get(a.prepBriefId) : null;
        return {
          _id: a._id,
          scheduledFor: a.scheduledFor,
          clientId: a.clientId,
          episodeId: a.episodeId,
          clientName: client?.name ?? "Client",
          episodeTitle: episode?.episodeTitle ?? "",
          hasPrep: !!prep,
          prepBriefId: a.prepBriefId ?? null,
        };
      })
    );
  },
});
