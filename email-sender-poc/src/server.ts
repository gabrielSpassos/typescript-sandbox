import { Resend } from 'resend';
import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { EmailService } from './services/email.service.js';

const env = loadEnv();
const resend = new Resend(env.RESEND_API_KEY);
const emailService = new EmailService({
  client: resend,
  defaultFrom: env.EMAIL_FROM,
});

const app = createApp({ emailService });

const server = app.listen(env.PORT, () => {
  console.log(`Email sender API listening on http://localhost:${env.PORT}`);
});

function shutdown(signal: string): void {
  console.log(`Received ${signal}. Shutting down HTTP server...`);
  server.close((error) => {
    if (error) {
      console.error('Error while closing HTTP server:', error);
      process.exit(1);
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
