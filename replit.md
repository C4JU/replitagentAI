# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Multi-AI Chat Hub for Brazilian students embedded as an iframe in the CADEMI platform (https://mba.frons.com.br). Students authenticate with their CADEMI email, then chat with 4 premium AIs: ChatGPT, Claude, Gemini, and Perplexity. Chat history is saved per student. UI is in Portuguese (Brazil) with a dark theme.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + Tailwind CSS v4 + shadcn/ui
- **State management**: TanStack React Query
- **Routing**: Wouter

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── ai-chat/            # React frontend (Vite) - Chat Hub UI
│   │   └── src/
│   │       ├── pages/      # login.tsx, chat.tsx
│   │       ├── components/ # chat/ (sidebar, chat-area, model-selector), ui/ (shadcn)
│   │       └── hooks/      # use-auth.ts, use-chat-stream.ts
│   └── api-server/         # Express API server
│       └── src/
│           ├── routes/     # auth, providers, conversations, webhooks, health
│           ├── lib/        # ai-providers.ts, cademi.ts, logger.ts
│           └── middlewares/# auth.ts
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Key Features

### Authentication
- Students log in with their CADEMI email
- Email is verified against CADEMI API (`/api/v1/usuario/{email}`)
- Dev mode: allows all logins when `CADEMI_API_KEY` is not set
- Session-based auth with express-session + connect-pg-simple

### AI Providers
- **ChatGPT** (OpenAI GPT-4o) - ID: `chatgpt`, env: `OPENAI_API_KEY`
- **Claude** (Anthropic) - ID: `claude`, env: `ANTHROPIC_API_KEY`
- **Gemini** (Google) - ID: `gemini`, env: `GOOGLE_GEMINI_API_KEY`
- **Perplexity** (Sonar Pro) - ID: `perplexity`, env: `PERPLEXITY_API_KEY`
- All use SSE streaming for real-time responses
- Providers shown as available/unavailable based on configured API keys

### Database Schema
- `users` - id, email, name, cademiId, verified, timestamps
- `conversations` - id, userId, provider, title, timestamps
- `messages` - id, conversationId, role, content, timestamp

### Security
- CORS restricted to CADEMI domain + localhost in dev
- Session secret required in production
- CADEMI API key required in production
- SameSite=None + Secure cookies in production (for iframe embedding)
- SameSite=Lax in development

### API Routes (mounted at /api)
- `POST /auth/login` - Login with email
- `POST /auth/logout` - Logout
- `GET /auth/me` - Get current user
- `GET /providers` - List AI providers
- `GET /conversations` - List conversations
- `POST /conversations` - Create conversation
- `GET /conversations/:id` - Get conversation with messages
- `PATCH /conversations/:id` - Update conversation title
- `DELETE /conversations/:id` - Delete conversation
- `POST /conversations/:id/messages` - Send message (SSE streaming response)
- `POST /webhooks/cademi` - CADEMI webhook for auto-registration

## Required Environment Variables

- `DATABASE_URL` - PostgreSQL connection string (auto-provided by Replit)
- `SESSION_SECRET` - Session encryption secret (required in production)
- `CADEMI_API_KEY` - CADEMI API key for student verification
- `OPENAI_API_KEY` - OpenAI API key for ChatGPT
- `ANTHROPIC_API_KEY` - Anthropic API key for Claude
- `GOOGLE_GEMINI_API_KEY` - Google API key for Gemini
- `PERPLEXITY_API_KEY` - Perplexity API key

## Development

- Frontend: `pnpm --filter @workspace/ai-chat run dev` (port from PORT env var, proxy /api to 8080)
- API: `pnpm --filter @workspace/api-server run dev` (port 8080)
- Codegen: `pnpm --filter @workspace/api-spec run codegen`
- DB push: `pnpm --filter @workspace/db run push`

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck`
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array
