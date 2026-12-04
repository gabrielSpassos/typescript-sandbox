# Secret Santa POC (`amigo-secreto-poc`)

A TypeScript proof-of-concept (POC) that performs a random Secret Santa draw from a `name -> email` JSON map and sends each participant their Secret Santa match via the **Resend API**, with a `--dry-mode` option for previewing pairings without sending emails.

## Prerequisites

- Node.js `v20+` (developed on `v24+`)
- A [Resend](https://resend.com) account and API key (only required for real mode, not `--dry-mode`)

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your `.env` file from the example template:

   ```bash
   cp .env.example .env
   ```

3. Edit `.env` and configure your values:

   ```env
   RESEND_API_KEY=re_your_api_key_here
   EMAIL_FROM=onboarding@resend.dev
   ```

   > **Resend Sandbox Note:** With the default `onboarding@resend.dev` sender (no custom domain verified yet), Resend only allows sending emails to the email address registered on your Resend account.

4. Create your participants map file (default: `participants.json`):

   ```bash
   cp participants.example.json participants.json
   ```

   Format (`Name -> Email`):

   ```json
   {
     "Alice": "alice@example.com",
     "Bob": "bob@example.com",
     "Charlie": "charlie@example.com",
     "Diana": "diana@example.com"
   }
   ```

## Usage

### Dry Mode (logs pairings, sends no emails)

Run the draw and print who drew whom to the terminal without sending any emails:

```bash
npm run draw -- --dry-mode
```

Or pass a custom input file:

```bash
npm run draw -- --dry-mode --input participants.example.json
```

> `npm run draw --dry-mode` (without `--`) is also supported via `npm_config_dry_mode`.

### Real Mode (sends emails, zero logs)

Run the draw and send each participant an email with the name of their Secret Santa match. **Real mode produces no `stdout` output** so pairings remain secret:

```bash
npm run draw
```

Or specify a custom input file:

```bash
npm run draw -- --input path/to/participants.json
```

### Show CLI Help

```bash
npm run draw -- --help
```

## Scripts & Testing

| Command | Description |
| --- | --- |
| `npm run typecheck` | Run TypeScript type-checking across `src/` and `tests/` |
| `npm run build` | Compile `src/` into `dist/` |
| `npm run test:unit` | Run unit tests (`tests/unit/`) |
| `npm run test:integration` | Run 100-iteration Secret Santa integration tests (`tests/integration/`) |
| `npm test` | Run both unit and integration test suites |
| `npm run draw -- --dry-mode` | Run draw and print pairings without sending emails |
| `npm run draw` | Run draw silently and send Secret Santa emails |
