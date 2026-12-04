import type { CreateEmailOptions } from 'resend';

export interface SendEmailInput {
  to: string;
  subject: string;
  text?: string;
  html?: string;
}

export interface EmailClientResponse {
  data: { id: string } | null;
  error: { message: string; statusCode?: number | null } | null;
}

export interface EmailClient {
  emails: {
    send(payload: CreateEmailOptions): Promise<EmailClientResponse>;
  };
}

export interface SendEmailResult {
  id: string;
}

/**
 * Represents an upstream failure returned by the email provider SDK.
 */
export class EmailProviderError extends Error {
  readonly statusCode?: number;

  constructor(message: string, statusCode?: number | null) {
    super(message);
    this.name = 'EmailProviderError';
    if (typeof statusCode === 'number') {
      this.statusCode = statusCode;
    }
  }
}

export interface EmailServiceOptions {
  client: EmailClient;
  defaultFrom: string;
}

/**
 * Service encapsulating email delivery via the Resend SDK.
 */
export class EmailService {
  private readonly client: EmailClient;
  private readonly defaultFrom: string;

  constructor(options: EmailServiceOptions) {
    this.client = options.client;
    this.defaultFrom = options.defaultFrom;
  }

  async sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
    if (!input.html && !input.text) {
      throw new Error('Either "text" or "html" content must be provided');
    }

    const base = {
      from: this.defaultFrom,
      to: input.to,
      subject: input.subject,
    };

    const payload: CreateEmailOptions = input.html
      ? { ...base, html: input.html, ...(input.text ? { text: input.text } : {}) }
      : { ...base, text: input.text as string };

    let response: EmailClientResponse;
    try {
      response = await this.client.emails.send(payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected email provider error';
      throw new EmailProviderError(message);
    }

    if (response.error) {
      throw new EmailProviderError(response.error.message, response.error.statusCode);
    }

    if (!response.data?.id) {
      throw new EmailProviderError('Email provider did not return a message ID');
    }

    return { id: response.data.id };
  }
}
