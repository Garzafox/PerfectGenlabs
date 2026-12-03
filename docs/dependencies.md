# Dependencies

Status: accepted. Issue: #126. ASVS 5.0.0 rows: V15.1.1 and V15.2.1 in `docs/asvs.md`.

## Time frames

The time frame starts on the day the advisory is public. By the end of the time frame, the repo must use a patched version or have no use of the vulnerable code.

| Severity | Time frame |
| -------- | ---------- |
| critical | 7 days     |
| high     | 30 days    |
| other    | 90 days    |

"Other" means moderate and low advisories, and old components with no advisory. An old component is one that its maintainers no longer support.

## How we find a problem

1. Dependabot opens update pull requests each week (`.github/dependabot.yml`).
2. The CI job `audit` runs `pnpm audit:gate` on each pull request, on each push to `main` and in the merge queue.
3. The job fails on a high or critical advisory that has no valid exception.
4. Moderate and low advisories do not fail the job. Fix them inside the 90 day time frame.

## How we fix a problem

1. Upgrade the package. Use a pnpm override in `package.json` when the parent package is slow to update.
2. Run `pnpm install`, `pnpm audit` and the tests of the app that uses the package.
3. Open a pull request. Ask the owner to merge.

## Exceptions

Use an exception only when no patched version exists, or when the upgrade cannot finish before the end of the time frame.

1. Add an object to `docs/dependency-exceptions.json`.
2. Set `id` to the GHSA id of the advisory.
3. Set `added` to today and `expires` to a date not more than 7 days (critical) or 30 days (high) later.
4. Set `reason` to why the repo is safe until `expires`.
5. Open an issue that tracks the real fix.

```json
{
  "id": "GHSA-xxxx-xxxx-xxxx",
  "added": "2026-12-03",
  "expires": "2026-12-20",
  "reason": "No patch yet. The code path is not used. Tracked in #n."
}
```

Rules that `scripts/audit-gate.ts` checks:

1. An advisory with no exception fails the job.
2. An exception that expired fails the job again. Fix the package, or open a new pull request that the owner reviews.
3. An exception longer than the time frame of its severity fails the job.
4. An exception that matches no finding is a note. Remove it.
5. An audit result that the script cannot read fails the job. The gate does not pass by default.

`docs/dependency-exceptions.json` is empty today. The audit finds no high or critical advisory.

## Run the gate on your machine

```sh
pnpm audit:gate
node --test scripts/audit-gate.test.ts
```

## Owner

The workflow `.github/workflows/ci.yml` and `.github/dependabot.yml` are owner-only paths. A pull request that changes them gets the `owner-merge` label.
