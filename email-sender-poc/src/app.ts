import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { emailPayloadSchema } from './schemas/email.schema.js';
import { EmailProviderError, type EmailService } from './services/email.service.js';

export interface AppDependencies {
  emailService: Pick<EmailService, 'sendEmail'>;
}

interface JsonSyntaxError extends SyntaxError {
  status?: number;
  type?: string;
}

function isMalformedJsonError(error: unknown): error is JsonSyntaxError {
  return (
    error instanceof SyntaxError &&
    typeof (error as JsonSyntaxError).status === 'number' &&
    (error as JsonSyntaxError).status === 400
  );
}

/**
 * Builds the Express application with injected dependencies so it can be
 * tested without global environment side effects.
 */
export function createApp({ emailService }: AppDependencies): Express {
  const app = express();

  app.use(express.json());

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  app.post('/send-email', async (req: Request, res: Response) => {
    const parsed = emailPayloadSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || 'body',
          message: issue.message,
        })),
      });
      return;
    }

    const result = await emailService.sendEmail(parsed.data);
    res.status(200).json({
      success: true,
      id: result.id,
    });
  });

  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      error: 'Route not found',
    });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (isMalformedJsonError(err)) {
      res.status(400).json({
        success: false,
        error: 'Invalid JSON request body',
      });
      return;
    }

    if (err instanceof EmailProviderError) {
      res.status(502).json({
        success: false,
        error: err.message,
        ...(err.statusCode !== undefined ? { providerStatusCode: err.statusCode } : {}),
      });
      return;
    }

    console.error('Unhandled server error:', err);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  });

  return app;
}
