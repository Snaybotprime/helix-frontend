# Contributing to Helix Frontend

## Setup

1. Clone this repo
2. `npm install`
3. `npm start` — app runs on `localhost:3000`

No backend connection is needed for frontend work. The app will render UI shells with loading/empty states where live data would appear. This is expected — you're working on layout, styling, and component structure, not data flows.

## Branch Rules

- Never push directly to `main`
- Create feature branches: `sneh/<feature-name>`
- All merges via PR — Zan reviews and approves
- Keep PRs scoped — one feature per PR

## What's In Scope

- CSS, layout, spacing, colors, typography
- Component structure and styling
- Visual polish and responsive fixes

## What's Out of Scope

- Auth changes, API service layer, proxy config
- Anything in `src/services/` — check with Zan first
- Anything in `src/context/` — check with Zan first
- Environment variables or `.env.*` files
