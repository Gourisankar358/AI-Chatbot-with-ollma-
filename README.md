# GS

A full-stack chatbot with a Next.js frontend and a separate Express API. The API stores conversations in MongoDB and calls a local Ollama model through LangChain.

## Structure

```text
src/
	app/                 Next.js route, layout, and global styles
	features/auth/       Login, registration, auth state, route gate
	features/chat/
	  api/               Chat API client
	  types/             Chat UI and API types
	  ChatInterface.tsx  Chat feature entry component
server/
	src/config/          Environment and database setup
	src/modules/auth/    User, credentials, refresh-session handling
	src/modules/chat/    Chat controller, validation, service, repository, model
	src/middleware/      Authentication and shared API errors
	src/routes/          API route composition and health endpoint
	src/app.ts           Express middleware setup
	src/server.ts        Database lifecycle and HTTP server startup
```

## Requirements

- Node.js 20.19 or newer
- MongoDB running locally or a MongoDB connection string
- Ollama running locally with the configured model available

## Run locally

Install the frontend and API packages:

```bash
npm install
npm install --prefix server
```

Copy `.env.example` to `.env.local` and `server/.env.example` to `server/.env`. Change `MONGODB_URI` if MongoDB is not local. In development, the API generates temporary JWT secrets when they are missing or still use the example placeholders; restarting the API invalidates existing refresh cookies. For production, generate two different secrets and set `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET` in the deployment environment:

```bash
openssl rand -base64 48
openssl rand -base64 48
```

Then fetch the default Ollama model:

```bash
ollama pull llama3.2
```

Run the frontend and API in separate terminals:

```bash
npm run dev
npm run dev:api
```

Open http://localhost:3000. The API health check is at http://localhost:4000/api/health.

## Run with Docker Compose

Docker Compose starts the frontend, API, MongoDB, and Ollama. Copy `.env.compose.example` to `.env`, set two distinct random secrets, then start the stack:

```bash
cp .env.compose.example .env
docker compose up --build -d
docker compose exec ollama ollama pull llama3.2
```

Open http://localhost:3000. The first model download can take a while; Ollama keeps models in a named volume. MongoDB data is also stored in a named volume. The API health check is available at http://localhost:4000/api/health. To stop containers while keeping data, run `docker compose down`. `docker compose down -v` also deletes the MongoDB and Ollama data volumes.

On pushes to `main` and version tags, GitHub Actions builds and publishes frontend and backend images to GitHub Container Registry (GHCR); pull requests build without publishing. Make the packages public or authenticate to GHCR on the deployment host before pulling private images.

## Deploy behind Nginx on a VPS

Example Nginx server blocks are in `deploy/nginx/`: one serves the Next.js frontend on the main domain and one serves the API on a subdomain. Copy each file to your VPS Nginx `sites-available` directory, replace the example hostnames, then enable both sites. These examples expect Compose to publish the frontend on `127.0.0.1:3000` and backend on `127.0.0.1:4000`; restrict those ports to localhost in the Compose port mappings on the VPS so public traffic goes through Nginx.

For example, with `example.com` and `api.example.com`, set `WEB_ORIGIN=https://example.com` in the VPS `.env`. Build the frontend with the public API URL set to `https://api.example.com/api` (set `NEXT_PUBLIC_API_URL` in the frontend build args). Then validate and reload Nginx with `sudo nginx -t` and `sudo systemctl reload nginx`. Configure DNS A records for both hostnames to point to the VPS, and enable HTTPS certificates for both hostnames before using the site in production.

Registration requires a valid email and a password of at least 12 characters. `POST /api/auth/register` and `POST /api/auth/login` return a short-lived access token and set a rotating refresh token in an HTTP-only cookie. The browser keeps the access token in React state only; `POST /api/auth/refresh` restores it after reload. `POST /api/auth/logout` revokes the refresh session.

Chat routes require a bearer access token. `GET /api/chat/sessions` lists the signed-in user's conversations, `GET /api/chat/sessions/:conversationId` loads one transcript, and `POST /api/chat` adds a turn. The session dropdown shows a preview from each conversation's first prompt and switches between the user's own sessions.

## Retrieval augmented chat (RAG)

The API embeds private knowledge snippets with Ollama's `nomic-embed-text` model and stores the text and vectors in MongoDB. To add source material, call the authenticated endpoint:

```http
POST /api/chat/knowledge
Authorization: Bearer <access-token>
Content-Type: application/json

{"source":"team-notes","text":"Paste at least 20 characters of reference text here."}
```

The endpoint splits text into overlapping chunks and embeds them. You can also upload PDF, TXT, or DOCX files (up to 10 MB); the API extracts their text before chunking. Each chat request embeds the question and uses MongoDB Vector Search to retrieve up to four similar chunks belonging only to the signed-in user, then includes them as reference context for Ollama.

Vector retrieval requires MongoDB Atlas or another MongoDB deployment that supports `$vectorSearch`; the default local `mongo:8` Compose service does not provide the Atlas Vector Search index capability. Configure an Atlas Vector Search index named `knowledge_vector_index` on the `knowledgechunks` collection with the definition in `deploy/mongodb/knowledge-vector-index.json`, and set `MONGODB_URI` to the Atlas connection string. The definition uses 768 dimensions for `nomic-embed-text` and filters by `userId`. Compose still pulls both the chat and embedding models automatically.

## Backend logging

The API writes structured Pino logs to stdout. HTTP logs include an `x-request-id` response header and a `[GS API][http]` component prefix; application logs use prefixes such as `[GS API][auth.service]`, `[GS API][chat.service]`, and `[GS API][database]`. Set `LOG_LEVEL=debug` for repository-level details or `warn`/`error` to reduce production volume. Passwords, access tokens, refresh tokens, authorization headers, cookies, query strings, and chat message contents are not logged.

## Production

Build with `npm run build` and `npm run build:api`; start with `npm start` and `npm run start:api`. Configure unique secrets through the deployment environment and serve over HTTPS. The refresh cookie is `SameSite=Strict`, so deploy the frontend and API on the same site. Use a shared rate-limit store when running multiple API instances. The MongoDB pool uses driver defaults; monitor connection utilization under real traffic before changing pool settings.

## Available Scripts

- `npm run dev`: Starts the development server for the frontend.
- `npm run dev:api`: Starts the development server for the API.
- `npm run build`: Builds the frontend for production.
- `npm run build:api`: Builds the API for production.
- `npm start`: Starts the production server for the frontend.
- `npm run start:api`: Starts the production server for the API.
- `npm run lint`: Runs the linter to check for code quality and style issues.
- `npm run format`: Formats the codebase according to the defined style guidelines.
- `npm run prepare`: Sets up Husky hooks for Git commit and push workflows.

### Husky Commit/Push Workflows

This project uses Husky and lint-staged after `npm install`:

- `commit-msg`: Rejects commit messages that do not follow the Conventional Commits format.
- `pre-commit`: Formats and ESLint-fixes staged JavaScript, TypeScript, CSS, JSON, and Markdown files.
- `pre-push`: Runs `npm run check`, including formatting validation, frontend lint, frontend type checking, frontend build, and backend build.

### Commit message format

Commits must start with one approved type followed by a short description:

```text
<type>(<optional scope>): <description>
```

Examples:

```text
feat(auth): add account dropdown
fix(chat): prevent duplicate session requests
docs: update setup instructions
chore: configure commitlint
```

Approved types: `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, and `test`.

# AI-Chatbot-with-ollma-
