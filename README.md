# UI Monorepo

A comprehensive collection of UI components and utilities for blockchain applications by Hemi Labs.

## 📦 Projects

This monorepo uses pnpm workspaces, and contains the following projects:

- **api**: The Portal API and its cron jobs, as one Cloudflare Worker. It replaces `portal-backend`.
- **packages/\***: Contains a comprehensive list of reusable packages.
  - **packages/btc-wallet**: Components for Bitcoin wallet integration (UniSat and OKX are supported).
  - **packages/hemi-tunnel-actions**: Package that contains viem actions to use the Hemi tunnel.
  - **packages/hemi-viem-stake-actions**: Package that contains viem actions to use the Hemi Stake.
  - **packages/sentry-privacy**: Sentry privacy settings and identifier redaction.
  - **packages/ve-hemi-actions**: Package that contains functions needed to interact with the staking contract veHEMI.
  - **packages/ve-hemi-epoch-rewards**: Package that contains viem actions to read and claim veHEMI rewards from the epoch rewards contract.
  - **packages/ve-hemi-rewards**: Package that contains functions needed to interact with the veHEMI rewards system.
- **portal**: Portal webapp living at [https://app.hemi.xyz](https://app.hemi.xyz).
- **portal-backend**: Various APIs and cron jobs the Portal uses.
- **subgraphs/\***: The different subgraphs needed for the portal, such as tunneling operations.

## Domain

[docs/DOMAIN.md](./docs/DOMAIN.md) covers the domain the repo works in: what Hemi is, how the tunnel works in each direction, and how the Portal rebuilds a user's operation history. Read it when working on tunneling, operation statuses or history syncing.

## Setup

This repo pins its package manager via the `packageManager` field in `package.json`. Enable [Corepack](https://nodejs.org/api/corepack.html) once so the correct pnpm version is used automatically:

```sh
corepack enable
```

Then, from the root of the repo:

```sh
pnpm install
```

This will setup all dependencies in all the workspaces. Check each workspace's README.md for further installation steps if needed.

## Deployment

Merging to `main` deploys to staging. Production releases are prepared by merging a release pull request from `main` into `prod`.

## MCP servers

This is the list of MCP servers that can be connected to. Use the listed guidelines to enable the connection of VS code to them

Note: Some guidelines may use settings customization, but VS code has standardize them into using mcp.json. Further info [here](https://code.visualstudio.com/docs/copilot/chat/mcp-servers)

- [Figma](https://help.figma.com/hc/en-us/articles/32132100833559-Guide-to-the-Dev-Mode-MCP-Server)

## Docker images

To locally check a Docker image for vulnerabilities, i.e. `portal-backend/api`, run the following commands:

```sh
docker build --tag temp-image:local portal-backend/api
docker scout cves --exit-code --only-severity critical,high --vex-author ".*" --vex-location . temp-image:local
```

In the case some vulnerabilities must be ignored, update `vex.json` by adding a new statement and update the file global timestamp too.
Following is an example of a statement to ignore a vulnerability in `glob` that originates in the installed NPM global package:

```json
{
  "@context": "https://openvex.dev/ns/v0.2.0",
  "author": "Your Name <your-email@hemi.xyz>",
  "statements": [
    {
      "vulnerability": {
        "name": "CVE-2025-64756"
      },
      "products": [
        { "@id": "pkg:npm/glob@10.4.5" },
        { "@id": "pkg:npm/glob@11.0.3" }
      ],
      "status": "not_affected",
      "justification": "vulnerable_code_not_in_execute_path"
    }
  ],
  "timestamp": "2026-03-24T00:00:00Z",
  "version": 1
}
```
