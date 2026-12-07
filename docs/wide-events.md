# Wide events in the Studio backend

Status: accepted. Issue: #100. Sources: "Logging Sucks" by Boris Tane (https://loggingsucks.com) and "Canonical Log Lines" by Stripe (https://stripe.com/blog/canonical-log-lines).

## Rule

Each Convex mutation and action writes one wide event. A query writes none. A query runs again on each data change, so one event for each run is noise and cost.

## How it works

1. `apps/social-media/convex/shared/builders.ts` wraps the Convex builders `mutation`, `internalMutation`, `action` and `internalAction`.
2. The wrapper runs the whole function, including the sign-in check, and writes the event once in a `finally` block.
3. A handler adds facts with `ctx.event.enrich({ persona: { id } })`.
4. The event is one JSON line. The Convex log stream carries the function path and the `request_id` beside it.

## Fields

| Field                                           | Meaning                                                                   |
| ----------------------------------------------- | ------------------------------------------------------------------------- |
| `wide_event`, `service`                         | Schema version and service name                                           |
| `kind`, `visibility`                            | `mutation` or `action`; `public` or `internal`                            |
| `outcome`                                       | `success`, `client_error` or `error`                                      |
| `timestamp`, `duration_ms`                      | Start time. Duration is for actions only                                  |
| `user.id`, `user.role`                          | The signed-in user, by ID                                                 |
| `error.code`                                    | The code of an app error (`client_error`)                                 |
| `error.type`, `error.message`                   | The class and a scrubbed message (`error`)                                |
| `persona.id`, `channel.id`                      | The records that the function works on                                    |
| `suggestions.count`                             | Number of name suggestions                                                |
| `instagram_code.found`                          | Whether the inbox had a code. Never the code                              |
| `meta_connect.step`                             | `start`, `complete` or `disconnect`                                       |
| `meta_connect.state_problem`                    | Why a `state` failed: `unknown`, `expired`, `other_session`               |
| `meta_connect.instagram_accounts`               | Number of Instagram accounts of a new token. Never the token              |
| `key_rotation.reencrypted`, `key_rotation.more` | Values that one rotation run re-encrypted, and whether a next run follows |

A mutation has no `duration_ms`, because Convex freezes the clock in a mutation. The Convex `function_execution` event holds the timing.

## Personal data and secrets

1. The `Enrichment` type in `shared/wideEvent.ts` is closed. It is the allow-list. A new field is a change to this type.
2. The event never holds arguments, results, names, emails, handles, passwords or keys.
3. An app error logs its code only. Its message can hold user input.
4. Other errors log the class and a message that `scrubText` cleans: it removes emails and long tokens, cuts validator values and limits the length to 500 characters.

## Coverage

The test `scripts/wide-event-coverage.test.ts` fails when a file other than `shared/builders.ts` registers a mutation or an action. The allow-list in that test must only shrink.

## Not covered

The HTTP routes of Better Auth in `convex/http.ts` and the functions of the Better Auth component are not wrapped. They belong to the library.

## Kill switches

1. A public action can declare `flag: '<name>'`, for example `personasAction({ flag: 'name-suggestions', ... })`.
2. Before the handler runs, `shared/flags.ts` asks PostHog for the flag. The token is the Convex env variable `POSTHOG_PROJECT_TOKEN`, read through `config` in `shared/builders.ts`.
3. When the flag is off, the action throws the code `DISABLED`. The event records the `flag` group (`name`, `value`, `source`).
4. When PostHog does not answer, or the token is not set, the default in the registry applies. All defaults are `true`, so a PostHog outage never stops an action.

| Flag                  | Action                                         |
| --------------------- | ---------------------------------------------- |
| `name-suggestions`    | `personas.nameActions.suggest` (spends money)  |
| `instagram-code-read` | `personas.inboxActions.latestInstagramCode`    |
| `instagram-connect`   | `personas.connectActions.start` and `complete` |

Owner steps: create the flags in PostHog, then run `npx convex env set POSTHOG_PROJECT_TOKEN <token>` on each deployment.
