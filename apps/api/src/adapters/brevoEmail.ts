import type { EmailAdapter, EmailMessage } from "@unamed/shared";
import { BRAND } from "@unamed/shared";
import type { Database } from "../db/index";
import { devEmailInbox } from "../db/schema";

/** Transactional email adapter powered by Brevo free tier (300 emails/day). */
export class BrevoEmailAdapter implements EmailAdapter {
  constructor(
    private readonly apiKey: string,
    private readonly fromEmail: string,
    private readonly fromName: string = BRAND.name,
    private readonly db?: Database,
  ) {}

  async send(message: EmailMessage): Promise<{ id: string; delivered: boolean }> {
    const id = `brevo-${crypto.randomUUID()}`;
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

    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": this.apiKey,
      },
      body: JSON.stringify({
        sender: { name: this.fromName, email: this.fromEmail },
        to: [{ email: message.to }],
        subject: message.subject,
        textContent: message.text,
        htmlContent: message.html ?? `<p>${message.text.replace(/\n/g, "<br/>")}</p>`,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn(`[BrevoEmail] failed (${res.status}): ${errText.slice(0, 200)}`);
      return { id, delivered: false };
    }

    const data = (await res.json().catch(() => ({}))) as { messageId?: string };
    return { id: data.messageId ?? id, delivered: true };
  }
}
