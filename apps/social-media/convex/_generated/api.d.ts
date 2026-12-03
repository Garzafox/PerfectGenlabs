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
import type * as http from "../http.js";
import type * as personas_adapters_jmap from "../personas/adapters/jmap.js";
import type * as personas_adapters_openRouter from "../personas/adapters/openRouter.js";
import type * as personas_builders from "../personas/builders.js";
import type * as personas_channelSecrets from "../personas/channelSecrets.js";
import type * as personas_domain_birthday from "../personas/domain/birthday.js";
import type * as personas_domain_handle from "../personas/domain/handle.js";
import type * as personas_domain_instagramCode from "../personas/domain/instagramCode.js";
import type * as personas_domain_secretBox from "../personas/domain/secretBox.js";
import type * as personas_domain_suggestions from "../personas/domain/suggestions.js";
import type * as personas_inboxActions from "../personas/inboxActions.js";
import type * as personas_nameActions from "../personas/nameActions.js";
import type * as personas_personas from "../personas/personas.js";
import type * as personas_tables from "../personas/tables.js";
import type * as shared_auth from "../shared/auth.js";
import type * as shared_builders from "../shared/builders.js";
import type * as shared_composeTables from "../shared/composeTables.js";
import type * as shared_errors from "../shared/errors.js";
import type * as shared_locales from "../shared/locales.js";
import type * as shared_roles from "../shared/roles.js";
import type * as users_bootstrap from "../users/bootstrap.js";
import type * as users_builders from "../users/builders.js";
import type * as users_me from "../users/me.js";
import type * as users_signInLimit from "../users/signInLimit.js";
import type * as users_tables from "../users/tables.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  http: typeof http;
  "personas/adapters/jmap": typeof personas_adapters_jmap;
  "personas/adapters/openRouter": typeof personas_adapters_openRouter;
  "personas/builders": typeof personas_builders;
  "personas/channelSecrets": typeof personas_channelSecrets;
  "personas/domain/birthday": typeof personas_domain_birthday;
  "personas/domain/handle": typeof personas_domain_handle;
  "personas/domain/instagramCode": typeof personas_domain_instagramCode;
  "personas/domain/secretBox": typeof personas_domain_secretBox;
  "personas/domain/suggestions": typeof personas_domain_suggestions;
  "personas/inboxActions": typeof personas_inboxActions;
  "personas/nameActions": typeof personas_nameActions;
  "personas/personas": typeof personas_personas;
  "personas/tables": typeof personas_tables;
  "shared/auth": typeof shared_auth;
  "shared/builders": typeof shared_builders;
  "shared/composeTables": typeof shared_composeTables;
  "shared/errors": typeof shared_errors;
  "shared/locales": typeof shared_locales;
  "shared/roles": typeof shared_roles;
  "users/bootstrap": typeof users_bootstrap;
  "users/builders": typeof users_builders;
  "users/me": typeof users_me;
  "users/signInLimit": typeof users_signInLimit;
  "users/tables": typeof users_tables;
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

export declare const components: {
  betterAuth: import("../betterAuth/_generated/component.js").ComponentApi<"betterAuth">;
};
