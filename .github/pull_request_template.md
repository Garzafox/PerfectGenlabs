Closes #

## Summary

Show the change in its smallest form: a diff sketch, a tree or a Mermaid diagram.
A change in `apps/social-media/convex` must show the changed flow: a `mermaid` block here or a screenshot in Test evidence.
If the change alters no flow, write this line with the reason: `no-flow-change: <reason>`.
The `PR evidence` check fails without one of them.

## Test evidence

- [ ] `pnpm lint`
- [ ] `pnpm lint:comments`
- [ ] `pnpm typecheck`
- [ ] `pnpm test`
- [ ] `pnpm build`

Show a screenshot of the changed flow. Make it with the `verify` skill (`.claude/skills/verify/SKILL.md`).
A change to a `.tsx` or `.css` file in `src`, to `apps/social-media/messages` or to `public` images must show an image. The `PR evidence` check fails without one.
Use test accounts and local data only. If the change has no visible effect, write this line with the reason: `no-visual-change: <reason>`.

## Merge risk

- Does this change `.github/workflows/`, secrets, a Dockerfile or the Convex schema? These changes wait for the owner.
- Does this change add an endpoint (a public Convex function, an HTTP route or a server route)? Update the rows it touches in `docs/asvs.md`.
- Agents do not merge in this repo. The owner merges.
