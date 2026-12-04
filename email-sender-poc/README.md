# Email Sender POC

A TypeScript proof-of-concept (POC) that reads environment variables, validates payloads with Zod, and sends emails via the **Resend API** through both an **HTTP API** (`POST /send-email`) and a **`package.json` CLI script** (`npm run send-email`).

## Prerequisites

- Node.js `v20+` (developed on `v24+`)
- A [Resend](https://resend.com) account and API key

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
   PORT=3000
   RESEND_API_KEY=re_your_api_key_here
   EMAIL_FROM=onboarding@resend.dev
   ```

> **Resend Sandbox Note:** With the default `onboarding@resend.dev` sender (no custom domain verified yet), Resend only allows sending emails to the email address registered on your Resend account. Attempting to send to other recipients will return a `403` error from Resend until you verify a domain.

## Usage

### 1. Run the HTTP API

Start the development server:

```bash
npm run dev
```

Or build and run the compiled JavaScript:

```bash
npm run build
npm start
```

Check server health:

```bash
curl http://localhost:3000/health
```

Send an email via `POST /send-email`:

```bash
curl -X POST http://localhost:3000/send-email \
  -H "Content-Type: application/json" \
  -d '{
    "to": "gabrielsantos45725@gmail.com",
    "subject": "Hello from TypeScript POC",
    "text": "This email was sent using Resend and Express!"
  }'
```

You can also send HTML content by passing `"html"` instead of (or alongside) `"text"`.

### 2. Trigger Email Sending from `package.json` CLI

Send a single test email directly from the terminal without starting the HTTP server:

```bash
npm run send-email -- --to your-email@example.com
```

With custom subject and HTML/text options:

```bash
npm run send-email -- \
  --to your-email@example.com \
  --subject "Custom Subject" \
  --html "<h1>Hello</h1><p>Sent from the CLI trigger.</p>"
```

Show CLI help:

```bash
npm run send-email -- --help
```

## Scripts & Testing

| Command | Description |
| --- | --- |
| `npm run typecheck` | Run TypeScript type-checking across `src/` and `tests/` |
| `npm run build` | Compile `src/` into `dist/` |
| `npm run test:unit` | Run unit tests (`tests/unit/`) |
| `npm run test:integration` | Run HTTP integration tests (`tests/integration/`) |
| `npm test` | Run both unit and integration test suites |
| `npm run dev` | Start HTTP API in watch mode |
| `npm start` | Start compiled HTTP API from `dist/server.js` |
| `npm run send-email -- --to <email>` | Trigger a one-off email send via CLI |
