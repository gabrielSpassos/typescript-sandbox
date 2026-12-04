# Implementation Plan — Secret Santa POC (`amigo-secreto-poc`)

This document outlines the architecture and implementation plan for a TypeScript proof-of-concept (POC) that performs a random Secret Santa draw from a `name -> email` map and sends each participant their match via the **Resend API**, exposed through an `npm run` CLI script supporting `--dry-mode`.

## Tech Stack

- **Runtime**: Node.js (`v24+`, native ESM `"type": "module"`)
- **Language**: TypeScript (`typescript`, `@types/node`, `tsx`)
- **Environment & Validation**: `dotenv` + `zod` (pure `parseEnv` + `loadEnv` at runtime)
- **Email Provider**: `resend` (official TypeScript SDK)
- **Testing**: Node.js built-in test runner (`node:test` + `node:assert/strict`) executed via `tsx`, split into `tests/unit/` and `tests/integration/`

## Project Structure

```text
amigo-secreto-poc/
├── .env.example
├── .gitignore
├── .nvmrc
├── package.json
├── tsconfig.json                   # Type-checking across src/ and tests/
├── tsconfig.build.json             # Production build compiling src/ -> dist/
├── participants.example.json       # Example { "Name": "email" } map
├── PLAN.md
├── README.md
├── src/
│   ├── config/
│   │   └── env.ts                  # Pure parseEnv() + loadEnv() with Zod validation
│   ├── schemas/
│   │   └── participants.schema.ts  # Zod validation for the name -> email map
│   ├── services/
│   │   ├── draw.service.ts         # Random derangement generator (crypto.randomInt)
│   │   ├── email.service.ts        # EmailService + EmailProviderError (Resend wrapper)
│   │   └── secret-santa.service.ts # Orchestration for real mode and dry mode
│   └── scripts/
│       └── draw.ts                 # CLI entrypoint triggered by `npm run draw`
└── tests/
    ├── unit/
    │   ├── env.test.ts
    │   ├── participants.schema.test.ts
    │   ├── draw.service.test.ts
    │   ├── email.service.test.ts
    │   └── draw.cli.test.ts
    └── integration/
        └── secret-santa.test.ts    # 100-iteration full draw verification
```

## Component Details

### 1. Input Map & Validation (`src/schemas/participants.schema.ts`)
- Reads a JSON object mapping participant names to email addresses (`{ "Alice": "alice@example.com", ... }`).
- Validates non-empty trimmed names, valid email addresses, uniqueness of names and emails (case-insensitive), and a minimum of 2 participants.

### 2. Draw Algorithm (`src/services/draw.service.ts`)
- Generates a uniformly random **derangement** using Fisher-Yates shuffle backed by `node:crypto`'s `randomInt`, retrying if any participant is assigned to themselves.
- Guarantees that every participant draws someone else and is drawn exactly once.

### 3. Email Delivery (`src/config/env.ts` & `src/services/email.service.ts`)
- Validates `RESEND_API_KEY` and `EMAIL_FROM` (plain or RFC 5322 display-name format).
- Wraps the Resend SDK behind `EmailService` with dependency injection (`EmailClient`) and `EmailProviderError`.

### 4. CLI & Logging Rules (`src/scripts/draw.ts` & `src/services/secret-santa.service.ts`)
- Triggered via `npm run draw` (or `npm start`), supporting `--input <path>`, `--dry-mode` (also via `npm_config_dry_mode=true`), and `--help`.
- **Dry mode (`--dry-mode`)**: runs the draw, prints pairings (`Giver -> Receiver`) to `stdout`, does not require `.env`, and sends no emails.
- **Real mode**: runs the draw, sends one email per participant revealing only their assigned Secret Santa name, and emits **zero** `stdout` logs.

### 5. Verification (`tests/`)
- Unit tests covering env parsing, participant map validation, derangement logic, `EmailService`, and CLI behavior.
- Integration test executing the full flow **100 times** in both real mode and dry mode, asserting a complete bijection with no missing or duplicated participants and zero `stdout` output in real mode.
