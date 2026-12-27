# Local setup

For a fresh installation, follow the [three-profile installation guide](installation.md). The [publication and transfer guide](windows-publication-and-transfer.md) gives additional Windows and first-publication detail. Both describe registration of the existing trained model without retraining.

The application uses a local SQLite database and local storage. `DATABASE_URL` is relative to `prisma/schema.prisma`; the default points to `storage/localvision.db`. `STORAGE_ROOT` is relative to the checkout. Copy `.env.example` to a private `.env` and generate unique `BETTER_AUTH_SECRET` and `AI_ENGINE_TOKEN` values per computer. These files and local storage are ignored by Git.

After `npm.cmd ci` and installing the chosen Python profile into `ai/.venv`, run `npm.cmd run setup`. This generates the Prisma client, creates the SQLite file on first use, applies tracked migrations, and creates storage directories. Existing databases are left intact. Create the initial administrator with `npm.cmd run admin:create` and explicit `ADMIN_EMAIL`/`ADMIN_PASSWORD` environment variables; public registration is disabled. Run `npm.cmd run start:local` to start the Next.js web app and FastAPI engine together.

The source repository does not contain administrator credentials, databases, datasets, weights, or uploaded images. Transfer only the documented Phase 2 artifact bundle through a private channel when setting up another workstation.
