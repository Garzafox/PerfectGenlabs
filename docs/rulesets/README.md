# Rulesets

These files are the source of the GitHub rulesets on `Garzafox/PerfectGenlabs`. Keep each file the same as the live ruleset.

| File                                | Ruleset       | Branches                | Rules                                                        |
| ----------------------------------- | ------------- | ----------------------- | ------------------------------------------------------------ |
| `main-require-pr.json`              | `require PR`  | `main`                  | Pull request, 13 required checks, no deletion, no force push |
| `release-branches-cant-delete.json` | `cant delete` | `staging`, `production` | No deletion, no force push                                   |

```mermaid
flowchart LR
  PR[Pull request] --> RC{13 required checks green?}
  RC -- no --> Blocked[Merge blocked]
  RC -- yes --> Main[main]
  Main --> Promote[promote-staging: fast-forward] --> Staging[staging]
  Staging --> Release[release: fast-forward] --> Production[production]
```

## Decisions

- The required approvals are 0. The repo has one owner, and GitHub does not let an author approve a pull request of their own.
- The required checks are the jobs that run on every pull request. A job with a path filter must not be a required check, because a skipped check blocks the merge.
- The required check names are the check run names of the `github-actions` app (`integration_id` 15368). If you rename a job, change this file and the live ruleset in the same pull request.
- The `staging` and `production` workflows push with a fast-forward, so the `non_fast_forward` rule does not block them.
- There is no merge queue. The owner dropped it on 2026-12-05, because a merge queue runs CI again for each merge and increases the CI cost.
- The rulesets have no bypass actors. Only the owner changes a bypass list, in the GitHub UI.

## Commands

1. List the live rulesets.

   ```bash
   gh api repos/Garzafox/PerfectGenlabs/rulesets
   ```

2. Create the `main` ruleset, if it does not exist.

   ```bash
   gh api repos/Garzafox/PerfectGenlabs/rulesets -X POST --input docs/rulesets/main-require-pr.json
   ```

3. Update a ruleset that exists. Replace `<id>` with the id from step 1.

   ```bash
   gh api repos/Garzafox/PerfectGenlabs/rulesets/<id> -X PUT --input docs/rulesets/main-require-pr.json
   ```

4. Compare a live ruleset with its file.

   ```bash
   gh api repos/Garzafox/PerfectGenlabs/rulesets/<id> --jq '{name,enforcement,conditions,rules}'
   ```
