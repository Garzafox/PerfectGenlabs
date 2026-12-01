Closes #

## Summary

Show the change in its smallest form: a diff sketch, a tree or a Mermaid diagram.

## Test evidence

- [ ] `pnpm lint`
- [ ] `pnpm lint:comments`
- [ ] `pnpm typecheck`
- [ ] `pnpm test`
- [ ] `pnpm build`

Show a screenshot or a clip of the changed flow. Make it with the `verify` skill (`.claude/skills/verify/SKILL.md`).
Use test accounts and local data only. If the change has no visible effect, write `no-visual-change:` and the reason.

## Merge risk

- Does this change `.github/workflows/`, secrets, a Dockerfile or the Convex schema? These changes wait for the owner.
- Agents do not merge in this repo. The owner merges.
