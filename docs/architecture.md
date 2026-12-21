# Architecture

The application uses Next.js App Router and TypeScript in strict mode. Server Components handle protected pages and health checks; Client Components are restricted to interactive sign-in, sign-out, theme, and navigation controls.

`src/app` contains routes and layouts. `src/components` holds reusable UI and shell components. `src/server` contains database, authentication, and filesystem services. `src/lib` contains client-safe utilities. Prisma schema and migrations live in `prisma`; persistent runtime data lives outside source code under the configurable storage root.

Better Auth owns password hashing, sessions, and cookies. Its route handler is the sole auth HTTP boundary. The platform layout requires a server-side session before rendering protected pages. Future API routes must enforce the same server-side authorization.

The storage service exposes named areas and permits only generated, validated path segments. It resolves paths against the storage root and rejects traversal input. Binary artifacts will remain on disk; SQLite stores metadata only.

No AI engine is present. The dashboard states that an engine is not configured and all AI-dependent views use unavailable states. A future local Python service will be introduced behind typed HTTP contracts without moving authentication, persistence, or filesystem authorization out of Next.js.

The integration-ready client is in `src/server/ai`. It validates engine contracts with Zod, defaults to localhost, and treats timeouts or network failures as an unavailable engine. Job drafts are persisted by Next.js; the engine never writes SQLite directly.
