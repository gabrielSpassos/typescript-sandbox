import { realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { Resend } from 'resend';
import { loadEnv, type Env } from '../config/env.js';
import { parseParticipantsMap, type Participant } from '../schemas/participants.schema.js';
import { EmailService } from '../services/email.service.js';
import { runSecretSanta, type EmailSender } from '../services/secret-santa.service.js';

export const DEFAULT_INPUT_PATH = 'participants.json';

export const CLI_USAGE = `Usage: npm run draw -- [options]

Options:
  --input <path>   Path to JSON file mapping participant names to emails (default: "${DEFAULT_INPUT_PATH}")
  --dry-mode       Run the draw and print pairings without sending emails
  -h, --help       Show this help message`;

export type ParsedCliResult =
  | { kind: 'help' }
  | { kind: 'run'; inputPath: string; dryMode: boolean };

/**
 * Parses and validates CLI arguments (including npm `--dry-mode` config env).
 */
export function parseCliArgs(
  argv: string[],
  envSource: Record<string, string | undefined> = process.env,
): ParsedCliResult {
  const { values } = parseArgs({
    args: argv,
    options: {
      input: { type: 'string' },
      'dry-mode': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
    strict: true,
    allowPositionals: false,
  });

  if (values.help) {
    return { kind: 'help' };
  }

  const inputPath = (values.input ?? DEFAULT_INPUT_PATH).trim();
  if (!inputPath) {
    throw new Error('Invalid CLI arguments: --input path cannot be empty');
  }

  const dryMode = Boolean(values['dry-mode']) || envSource.npm_config_dry_mode === 'true';

  return {
    kind: 'run',
    inputPath,
    dryMode,
  };
}

/**
 * Reads and validates a participants JSON file from disk.
 */
export async function loadParticipantsFromFile(filePath: string): Promise<Participant[]> {
  const resolvedPath = resolve(filePath);
  let rawContent: string;
  try {
    rawContent = await readFile(resolvedPath, 'utf8');
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unable to read file';
    throw new Error(`Failed to read participants file "${filePath}": ${reason}`);
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawContent);
  } catch {
    throw new Error(`Invalid JSON in participants file "${filePath}"`);
  }

  return parseParticipantsMap(parsedJson);
}

export interface CliDependencies {
  env?: Record<string, string | undefined>;
  loadEnv?: () => Env;
  loadParticipants?: (filePath: string) => Promise<Participant[]>;
  createEmailService?: (env: Env) => EmailSender;
  stdout?: (message: string) => void;
  stderr?: (message: string) => void;
}

/**
 * Executes the Secret Santa CLI flow and returns a process exit code.
 */
export async function runDrawCli(argv: string[], deps: CliDependencies = {}): Promise<number> {
  const stdout = deps.stdout ?? ((msg: string) => console.log(msg));
  const stderr = deps.stderr ?? ((msg: string) => console.error(msg));

  let parsed: ParsedCliResult;
  try {
    parsed = parseCliArgs(argv, deps.env ?? process.env);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to parse CLI arguments';
    stderr(message);
    stderr('');
    stderr(CLI_USAGE);
    return 1;
  }

  if (parsed.kind === 'help') {
    stdout(CLI_USAGE);
    return 0;
  }

  try {
    const participants = await (deps.loadParticipants ?? loadParticipantsFromFile)(
      parsed.inputPath,
    );

    if (parsed.dryMode) {
      await runSecretSanta(participants, {
        dryMode: true,
        log: stdout,
      });
      return 0;
    }

    const env = (deps.loadEnv ?? loadEnv)();
    const emailService =
      deps.createEmailService?.(env) ??
      new EmailService({
        client: new Resend(env.RESEND_API_KEY),
        defaultFrom: env.EMAIL_FROM,
      });

    await runSecretSanta(participants, {
      dryMode: false,
      emailService,
    });
    return 0;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unexpected error while running Secret Santa';
    stderr(`Secret Santa draw failed: ${message}`);
    return 1;
  }
}

function isExecutedDirectly(): boolean {
  const entryPath = process.argv[1];
  if (!entryPath) {
    return false;
  }

  try {
    const resolvedEntry = realpathSync(resolve(entryPath));
    const currentFile = realpathSync(fileURLToPath(import.meta.url));
    return pathToFileURL(resolvedEntry).href === pathToFileURL(currentFile).href;
  } catch {
    return false;
  }
}

if (isExecutedDirectly()) {
  const exitCode = await runDrawCli(process.argv.slice(2));
  process.exit(exitCode);
}
