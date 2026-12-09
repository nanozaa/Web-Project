# Contributing

## Workflow

1. Create a feature branch from `main`.
2. Make focused changes and add or update relevant tests.
3. Run `npm test`, `npm run lint --workspace=frontend`, and `npm run build`.
4. Open a pull request against `main`.
5. Require the `CI` GitHub Actions workflow to pass before merging.

## Local setup

Follow `README.md` for environment variables, migrations, seed scripts, and local development.

## Commit messages

Use concise, imperative subject lines, for example:

- `Add server-side order filtering`
- `Fix refresh token rotation`
- `Document production deployment`

## Secrets

Never commit `.env` files or real credentials. Use `backend/.env.example` and `frontend/.env.example` as templates.

## Team collaboration

The team must add all actual contributors to the GitHub repository with the appropriate collaborator role. Do not create artificial commits or claim contributions for a team member. Before merging a pull request, the author and one reviewer should confirm that tests and the build pass.
