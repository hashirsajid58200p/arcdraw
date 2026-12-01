import type { EmailAdapter, EmailMessage } from "@unamed/shared";
import type { Database } from "../db/index.js";
import { devEmailInbox } from "../db/schema.js";

/**
 * ConsoleEmailAdapter logs outgoing emails to stdout and records them
 * in the D1 `dev_email_inbox` table for zero-cost local inspection.
 */
export class ConsoleEmailAdapter implements EmailAdapter {
  constructor(private readonly db: Database) {}

  async send(message: EmailMessage): Promise<{ id: string; delivered: boolean }> {
    const id = `email-${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();

    console.info(`[ConsoleEmailAdapter] To: ${message.to} | Subject: ${message.subject}`);
    console.info(message.text);

    await this.db.insert(devEmailInbox).values({
      id,
      recipient: message.to,
      subject: message.subject,
      bodyText: message.text,
      createdAt,
    });

    return { id, delivered: true };
  }
}
