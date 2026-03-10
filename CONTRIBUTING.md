# Contributing to Helix Frontend

## Setup
1. Clone this repo
2. Copy `.env.example` to `.env.devnet` and fill in values (ask Zan for credentials)
3. `npm install`
4. `npm start` (requires tunnel to DevNet - ask Zan for SSH access)

## Branch Rules
- Never push directly to `main`
- Create feature branches: `sneh/<feature-name>`
- All merges via PR - Zan reviews and approves
- Keep PRs scoped - one feature per PR

## What's In Scope
- UI polish, styling, component improvements
- Bug fixes for frontend behavior
- New UI components (discuss with Zan first)

## What's Out of Scope
- Auth changes, API service layer changes, proxy config
- Anything in `src/services/` - check with Zan first
