# Security policy

## Report a vulnerability

1. Open https://github.com/Garzafox/PerfectGenlabs/security/advisories/new.
2. Describe the problem and the steps to repeat it.
3. Do not open a public issue for a vulnerability.
4. Do not put secrets or client data in the report.

The owner replies through the same advisory.

## Scope

This policy covers the code in this repository: `apps/web` and `apps/social-media`.
It does not cover third-party services.

## Automated checks

- Secret scanning and push protection are on.
- Dependabot opens pull requests for security and version updates.
- CodeQL runs on the default branch and on pull requests.
- Each GitHub Action uses a full commit SHA. GitHub rejects an action that is not pinned.
