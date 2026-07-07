/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as account from "../account.js";
import type * as accountActions from "../accountActions.js";
import type * as aiConfig from "../aiConfig.js";
import type * as analytics from "../analytics.js";
import type * as appointments from "../appointments.js";
import type * as auth from "../auth.js";
import type * as authz from "../authz.js";
import type * as clients from "../clients.js";
import type * as desk from "../desk.js";
import type * as deskActions from "../deskActions.js";
import type * as emailStatus from "../emailStatus.js";
import type * as entitlements from "../entitlements.js";
import type * as episodes from "../episodes.js";
import type * as feedback from "../feedback.js";
import type * as http from "../http.js";
import type * as intake from "../intake.js";
import type * as intakeQueries from "../intakeQueries.js";
import type * as journey from "../journey.js";
import type * as migrations from "../migrations.js";
import type * as onboarding from "../onboarding.js";
import type * as passwordReset from "../passwordReset.js";
import type * as prep from "../prep.js";
import type * as recaps from "../recaps.js";
import type * as sessionInternal from "../sessionInternal.js";
import type * as sessions from "../sessions.js";
import type * as users from "../users.js";
import type * as waitlist from "../waitlist.js";
import type * as waitlistActions from "../waitlistActions.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  accountActions: typeof accountActions;
  aiConfig: typeof aiConfig;
  analytics: typeof analytics;
  appointments: typeof appointments;
  auth: typeof auth;
  authz: typeof authz;
  clients: typeof clients;
  desk: typeof desk;
  deskActions: typeof deskActions;
  emailStatus: typeof emailStatus;
  entitlements: typeof entitlements;
  episodes: typeof episodes;
  feedback: typeof feedback;
  http: typeof http;
  intake: typeof intake;
  intakeQueries: typeof intakeQueries;
  journey: typeof journey;
  migrations: typeof migrations;
  onboarding: typeof onboarding;
  passwordReset: typeof passwordReset;
  prep: typeof prep;
  recaps: typeof recaps;
  sessionInternal: typeof sessionInternal;
  sessions: typeof sessions;
  users: typeof users;
  waitlist: typeof waitlist;
  waitlistActions: typeof waitlistActions;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
