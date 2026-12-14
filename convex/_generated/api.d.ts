/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as authActions from "../authActions.js";
import type * as authCrypto from "../authCrypto.js";
import type * as billing from "../billing.js";
import type * as billingActions from "../billingActions.js";
import type * as billingRules from "../billingRules.js";
import type * as crons from "../crons.js";
import type * as designs from "../designs.js";
import type * as fitAnalytics from "../fitAnalytics.js";
import type * as http from "../http.js";
import type * as microBatches from "../microBatches.js";
import type * as seed from "../seed.js";
import type * as storageMaintenance from "../storageMaintenance.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  authActions: typeof authActions;
  authCrypto: typeof authCrypto;
  billing: typeof billing;
  billingActions: typeof billingActions;
  billingRules: typeof billingRules;
  crons: typeof crons;
  designs: typeof designs;
  fitAnalytics: typeof fitAnalytics;
  http: typeof http;
  microBatches: typeof microBatches;
  seed: typeof seed;
  storageMaintenance: typeof storageMaintenance;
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
