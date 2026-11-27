# Issue tracker

This repo uses GitHub Issues on `Garzafox/PerfectGenlabs`. Use the `gh` CLI. Do not keep issues in local Markdown files.

## Wayfinding operations

- **Labels.** A map has the label `wayfinder:map`. A ticket has one of `wayfinder:research`, `wayfinder:prototype`,
  `wayfinder:grilling` or `wayfinder:task`. Do not add other labels to maps or tickets.
- **Map.** One issue with the label `wayfinder:map`. Its body is the index: Destination, Notes, Decisions so far, Not
  yet specified, Out of scope.
- **Child tickets.** Tickets are native sub-issues of the map.

  ```bash
  ID=$(gh api repos/Garzafox/PerfectGenlabs/issues/<ticket> --jq .id)
  gh api -X POST repos/Garzafox/PerfectGenlabs/issues/<map>/sub_issues -F sub_issue_id=$ID
  ```

- **Blocking.** Use native issue dependencies ("blocked by").

  ```bash
  ID=$(gh api repos/Garzafox/PerfectGenlabs/issues/<blocker> --jq .id)
  gh api -X POST repos/Garzafox/PerfectGenlabs/issues/<blocked>/dependencies/blocked_by -F issue_id=$ID
  ```

- **Claim.** Assign the ticket to the dev who drives the map before any work: `gh issue edit <n> --add-assignee @me`.
- **Frontier.** The open, unassigned sub-issues of the map that have no open blockers. The `parent-issue:` search
  qualifier does not work through `gh issue list`, so use the sub-issues API:

  ```bash
  gh api repos/Garzafox/PerfectGenlabs/issues/<map>/sub_issues --paginate \
    --jq '.[] | select(.state=="open" and (.assignees|length)==0 and ((.issue_dependencies_summary.blocked_by // 0)==0)) | "\(.number) \(.title)"'
  ```

- **Resolve.** Post the answer as a comment that starts with `## Answer`. Close the issue as completed. Add one line to
  the map's "Decisions so far": `- [<ticket title>](<issue URL>): <one-line gist>`.
- **Out of scope.** Close the ticket as "not planned". Add one line to the map's "Out of scope" section.

## Maps

- [Social-media portal](https://github.com/Garzafox/PerfectGenlabs/issues/52)
