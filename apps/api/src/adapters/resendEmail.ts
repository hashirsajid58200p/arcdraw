import type { EmailAdapter, EmailMessage } from "@unamed/shared";
import { BRAND } from "@unamed/shared";
import type { Database } from "../db/index";
import { devEmailInbox } from "../db/schema";

/** Optional Resend adapter used when RESEND_API_KEY is configured instead of Brevo. */
export class ResendEmailAdapter implements EmailAdapter {
  constructor(
    private readonly apiKey: string,
    private readonly fromEmail: string,
    private readonly fromName: string = BRAND.name,
    private readonly db?: Database,
  ) {}

  async send(message: EmailMessage): Promise<{ id: string; delivered: boolean }> {
    const id = `resend-${crypto.randomUUID()}`;
    if (this.db) {
      await this.db
        .insert(devEmailInbox)
        .values({
          id,
          recipient: message.to,
          subject: message.subject,
          bodyText: message.text,
          createdAt: new Date().toISOString(),
        })
        .catch(() => {});
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        from: `${this.fromName} <${this.fromEmail}>`,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
    });

    if (!res.ok) {
      return { id, delivered: false };
    }
    const data = (await res.json().catch(() => ({}))) as { id?: string };
    return { id: data.id ?? id, delivered: true };
  }
}
