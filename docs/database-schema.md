# Database schema

SQLite is accessed through Prisma. IDs are opaque strings, timestamps use `createdAt` and `updatedAt`, and relationship deletes cascade from `User` to authentication accounts and sessions.

- `User` stores local user identity, role, and timestamps. Email is unique; the first bootstrap account is assigned `ADMIN`.
- `Session` stores persistent Better Auth session tokens and client metadata, indexed by user and unique token.
- `Account` stores Better Auth credential data. Password hashes are managed by Better Auth, never by application code.
- `Verification` is reserved for Better Auth verification flows.
- `AppSetting` is a key/value foundation for future platform configuration.

The initial migration is `20261214230000_init`. Never use reset commands against an existing database without an approved backup and explicit authorization.

Phase 2 adds project-scoped datasets, versions, classes, models, sources, images, knowledge fields, and activities. Phase 3 adds `Job`: a persistent draft/engine-lifecycle record with configuration JSON, progress, timestamps, errors, and artifact references.
