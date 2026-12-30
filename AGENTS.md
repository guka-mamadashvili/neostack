# NEOSTACK project conventions

- Keep the App Router split between localized public routes and the administrative workspace. Preserve explicit locale prefixes and the default Georgian route.
- Keep shared visual tokens in `src/app/site.css`. Public components use the bespoke architectural identity, while admin controls use the shadcn-style Button and Tabs primitives.
- Model content and translations relationally. Filter publication state on public queries, and check role and first-login password status on every protected mutation.
- Generate and commit Drizzle migrations. Use the direct database URL for migrations and the pooled URL for application requests.
- Protect private media with temporary R2 upload keys and server-side format verification. Only validated media attached to published content may be served publicly.
- Keep `.env.local`, `.local`, and test outputs out of Git. Use development-only fixtures and never seed them into production.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
