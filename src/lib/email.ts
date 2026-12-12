export interface Email {
  to: string;
  subject: string;
  text: string;
}

export interface EmailSender {
  send(email: Email): Promise<void>;
}

/** Records emails in memory. Used in dev and tests, and when no provider key is set. */
export class MemorySender implements EmailSender {
  sent: Email[] = [];
  async send(email: Email) {
    this.sent.push(email);
  }
}

/** Resend over plain fetch. Needs RESEND_API_KEY and EMAIL_FROM. */
export class ResendSender implements EmailSender {
  constructor(
    private apiKey: string,
    private from: string,
    private fetchImpl: typeof fetch = fetch,
  ) {}

  async send({ to, subject, text }: Email) {
    const res = await this.fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${this.apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from: this.from, to, subject, text }),
    });
    if (!res.ok) throw new Error(`Email send failed: ${res.status}`);
  }
}

export function getSender(env: Record<string, string | undefined> = process.env): EmailSender {
  return env.RESEND_API_KEY && env.EMAIL_FROM ? new ResendSender(env.RESEND_API_KEY, env.EMAIL_FROM) : new MemorySender();
}
