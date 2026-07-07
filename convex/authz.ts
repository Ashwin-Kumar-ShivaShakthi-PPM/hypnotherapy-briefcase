// Central authorization helpers. This is the SAME pattern used across the
// codebase since the security review — getAuthUserId → practitioner lookup
// via by_userId → ownership match on practitionerId — extracted so every
// new function reuses it instead of re-implementing it (BRIEF amendment 2).
//
// Every helper fails closed: no auth → null/throw before any read of the
// target row is returned to the caller.

import { getAuthUserId } from "@convex-dev/auth/server";
import type { QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";

export async function getPractitioner(
  ctx: QueryCtx
): Promise<Doc<"practitioners"> | null> {
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;
  return await ctx.db
    .query("practitioners")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .first();
}

export async function requirePractitioner(
  ctx: QueryCtx
): Promise<Doc<"practitioners">> {
  const practitioner = await getPractitioner(ctx);
  if (!practitioner) throw new Error("Only practitioners can do this.");
  return practitioner;
}

export async function requireOwnedClient(
  ctx: QueryCtx,
  practitioner: Doc<"practitioners">,
  clientId: Id<"clients">
): Promise<Doc<"clients">> {
  const client = await ctx.db.get(clientId);
  if (!client || client.practitionerId !== practitioner._id) {
    throw new Error("Client not found.");
  }
  return client;
}

export async function requireOwnedEpisode(
  ctx: QueryCtx,
  practitioner: Doc<"practitioners">,
  episodeId: Id<"episodes">
): Promise<Doc<"episodes">> {
  const episode = await ctx.db.get(episodeId);
  if (!episode || episode.practitionerId !== practitioner._id) {
    throw new Error("Episode not found.");
  }
  return episode;
}

// The logged-in client, for portal surfaces. Same fail-closed shape.
export async function getClientForUser(
  ctx: QueryCtx
): Promise<Doc<"clients"> | null> {
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;
  return await ctx.db
    .query("clients")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .first();
}
