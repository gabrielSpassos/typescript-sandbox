# Implementation Plan — Email Sender POC

This document outlines the architecture and implementation plan for a TypeScript proof-of-concept (POC) capable of reading environment variables and sending emails via the **Resend API**, exposed through both an **HTTP API** (`POST /send-email`) and a **`package.json` CLI trigger script** (`npm run send-email`).

## Tech Stack

- **Runtime**: Node.js (`v24+`, native ESM `"type": "module"`)
- **Language**: TypeScript (`typescript`, `@types/node`, `tsx`)
- **Environment & Validation**: `dotenv` + `zod` (pure `parseEnv` + fail-fast `loadEnv` at runtime entrypoints)
- **Email Provider**: `resend` (official TypeScript SDK)
- **HTTP Server**: `express` v5 + `@types/express`
- **Testing**: Node.js built-in test runner (`node:test` + `node:assert/strict`) executed via `tsx`, split into `tests/unit/` and `tests/integration/`

## Project Structure

```text
email-sender-poc/
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json                   # Type-checking across src/ and tests/
├── tsconfig.build.json             # Production build compiling src/ -> dist/
├── PLAN.md
├── README.md
├── src/
│   ├── config/
│   │   └── env.ts                  # Pure parseEnv() + loadEnv() with Zod validation
│   ├── schemas/
│   │   └── email.schema.ts         # Trimmed Zod schema for email payloads
│   ├── services/
│   │   └── email.service.ts        # EmailService + EmailProviderError (Resend SDK wrapper)
│   ├── scripts/
│   │   └── send-email.ts           # CLI entrypoint triggered by `npm run send-email`
│   ├── app.ts                      # createApp({ emailService }) Express factory + error middleware
│   └── server.ts                   # HTTP server entrypoint + graceful shutdown
└── tests/
    ├── unit/
    │   ├── env.test.ts             # Unit tests for env parsing and EMAIL_FROM formats
    │   ├── email.schema.test.ts    # Unit tests for payload schema edge cases
    │   ├── email.service.test.ts   # Unit tests for EmailService (mocked Resend client)
    │   └── send-email.cli.test.ts  # Unit tests for CLI arg parsing and execution
    └── integration/
        └── email.routes.test.ts    # Real HTTP integration tests for Express routes
```

## Component Details

### 1. Environment Configuration (`src/config/env.ts`)
- Exports a pure `parseEnv(source)` function (no import-time side effects, making unit and integration tests deterministic without `.env`) and `loadEnv()` (calls `dotenv.config()` and `parseEnv(process.env)`).
- Validates with `zod`:
  - `PORT`: positive integer (defaults to `3000`).
  - `RESEND_API_KEY`: required trimmed non-empty string.
  - `EMAIL_FROM`: required sender address accepting both `email@domain.com` and `Display Name <email@domain.com>` formats (RFC 5322 display name).
- Fails fast with clear field-level validation messages when configuration is invalid.

### 2. Email Payload Schema (`src/schemas/email.schema.ts`)
- Validates email payloads with `zod`:
  - `to`: trimmed valid email address.
  - `subject`: trimmed non-empty string (rejects whitespace-only values).
  - `text` / `html`: optional trimmed non-empty strings, with a refinement requiring at least one of `text` or `html`.

### 3. Email Service (`src/services/email.service.ts`)
- Encapsulates the Resend SDK behind `EmailService` with dependency injection (`EmailClient` interface) so tests can mock `emails.send` without network calls.
- Defines a typed `EmailProviderError` (carrying optional HTTP status code from the provider) for clear error mapping in the HTTP layer.

### 4. HTTP API (`src/app.ts` & `src/server.ts`)
- `createApp({ emailService })` builds an Express v5 app without global env side effects.
- `GET /health` -> `200 OK` `{ "status": "ok" }`.
- `POST /send-email`:
  - Validates JSON body with `emailSchema`.
  - Returns `200 OK` `{ "success": true, "id": "<message-id>" }`.
- Standardized JSON error contract (`{ "success": false, "error": "...", "details"?: ... }`):
  - `400 Bad Request` on malformed JSON bodies or Zod validation failures.
  - `404 Not Found` JSON response for unknown routes.
  - `502 Bad Gateway` (or safe provider status) on `EmailProviderError`.
  - `500 Internal Server Error` on unexpected failures.
- `src/server.ts` loads env, starts listening on `PORT`, and handles `SIGINT`/`SIGTERM` graceful shutdown.

### 5. `package.json` Trigger Script (`src/scripts/send-email.ts`)
- Triggered via `"send-email": "tsx src/scripts/send-email.ts"` (`npm run send-email -- --to ...`).
- Exports testable `parseCliArgs()` and `runSendEmailCli()` functions (running `main()` only when invoked directly).
- Supports `--to <email>` (required), `--subject <text>`, `--text <text>`, `--html <html>`, and `--help`, reusing `emailSchema` and `EmailService`.

### 6. Unit & Integration Tests (`tests/`)
- **Unit tests (`npm run test:unit`)**:
  - `env.test.ts`: defaults, missing/invalid variables, bare and display-name `EMAIL_FROM` formats.
  - `email.schema.test.ts`: valid payloads, whitespace trimming/rejection, missing `text`/`html`.
  - `email.service.test.ts`: successful send, provider error wrapping into `EmailProviderError`, thrown SDK error handling.
  - `send-email.cli.test.ts`: CLI flag parsing, `--help`, missing `--to` exit code/error, successful CLI execution with mocked service.
- **Integration tests (`npm run test:integration`)**:
  - `email.routes.test.ts`: boots `createApp` on an ephemeral port via `http.createServer` and executes real `fetch` requests against `GET /health`, `POST /send-email` (`200` text/html, `400` validation error, `400` malformed JSON, `502` provider failure), and unknown routes (`404`).
- `npm test` runs both unit and integration suites.

### 7. Documentation (`README.md`)
- Written in English with setup instructions, `.env.example` reference, Resend sandbox limitation note (`onboarding@resend.dev` can only send to the Resend account owner's email until a domain is verified), `curl` API examples, `npm run send-email` CLI examples, and test/build commands.

## Verification Plan

1. `npm run typecheck` (`tsc --noEmit`) — zero TypeScript errors across `src/` and `tests/`.
2. `npm run build` (`tsc -p tsconfig.build.json`) — clean ESM output in `dist/`.
3. `npm run test:unit` & `npm run test:integration` (`npm test`) — all unit and integration tests pass.
4. Smoke-check compiled `dist/` and CLI `--help` command.
