# Repository Guidelines

## Project Structure & Module Organization

- `src/index.ts` starts the Discord bot and Express server. Put slash commands, handlers, and bot services in `src/bot/` and HTTP routes in `src/api/routes/`.
- `client/` contains the React/Vite frontend. Public site pages live in `client/src/site/`, feature code in `client/src/features/`, and static assets in `client/public/`.
- `prisma/schema.prisma` and `prisma/migrations/` define the SQLite schema and migration history. Root tests live in `tests/`, with some feature tests alongside client code.

## Build, Test, and Development Commands

Use Node.js 20 to match CI. From the repository root:

- `npm ci && npm ci --prefix client && npx prisma generate` installs dependencies and generates Prisma Client. Use `.env.example` to configure local services. Keep credentials and local `.env` files out of Git.
- `npm run dev` starts the bot and API with Nodemon. In a second terminal, `npm run dev --prefix client` starts Vite and proxies `/api` to port 3000.
- `npm run build` validates the feature catalog, compiles the backend, builds the browser and SSR bundles, and prerenders SEO pages. `npm start` runs the built app.

## Coding Style & Naming Conventions

Read `RULES.md` before editing code. Match surrounding TypeScript style, typically four spaces in backend route handlers and two in React components. Use kebab-case for feature folders, PascalCase for React page files, and camelCase for utilities. Run frontend ESLint with `npm run lint --prefix client`.

## Testing Guidelines

Use Node’s `node:test` runner. Follow the `*.test.cjs` or `*.test.ts` pattern. CI runs `npm run test:cache` and `npm run test:seo` after the build. For CI/CD Visualizer changes, run `npm run test:cicd --prefix client`. Add targeted regression coverage for behavior changes. CI has no numeric coverage threshold.

## Commits & Pull Requests

Use short, imperative subjects such as “Align SEO assertions with Woni project copy.” History also uses scoped prefixes such as `fix(gym8d)`. Describe the change and verification in the PR, link related issues, and attach screenshots for visible UI changes.

## Technical Diagrams

Use Mermaid in Markdown when a complex flow benefits from a diagram. Base it on verified code and configuration, label proposed or unverified steps, and include the diagram or link to its file. Use Diagram Design for standalone HTML, or follow the requested format.
