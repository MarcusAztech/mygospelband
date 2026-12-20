import nodemailer from 'nodemailer';

export interface EnviadorEmail {
  enviarCodigo(email: string, codigo: string): Promise<void>;
}

/**
 * Para desenvolvimento: escreve o código no log da API em vez de mandar e-mail.
 * O envio de verdade (provedor transacional) entra quando a API for publicada.
 */
export class EnviadorConsole implements EnviadorEmail {
  constructor(private readonly log: (msg: string) => void = console.log) {}
  async enviarCodigo(email: string, codigo: string): Promise<void> {
    this.log(`[e-mail de desenvolvimento] código para ${email}: ${codigo}`);
  }
}

/**
 * Envio de verdade por SMTP (Hostinger, Resend, Amazon SES etc.).
 * EMAIL_SMTP_URL no formato smtps://usuario:senha@servidor:465
 */
function mensagemDoCodigo(codigo: string) {
  return {
    subject: `${codigo} é o seu código do MyGospelBand`,
    text: `Seu código para entrar no MyGospelBand é ${codigo}.\n\nEle vale por 10 minutos. Se não foi você que pediu, pode ignorar este e-mail.`,
  };
}

export class EnviadorSmtp implements EnviadorEmail {
  private readonly transporte;
  constructor(url: string, private readonly remetente: string) {
    this.transporte = nodemailer.createTransport(url);
  }
  async enviarCodigo(email: string, codigo: string): Promise<void> {
    await this.transporte.sendMail({
      from: this.remetente,
      to: email,
      ...mensagemDoCodigo(codigo),
    });
  }
}

/**
 * Envio pela API de e-mail da Hostinger, com um token restrito a uma caixa
 * (não precisa da senha da caixa). O remetente é a própria caixa.
 * POST https://api.mail.hostinger.com/api/v1/mailboxes/{caixa}/send
 */
export class EnviadorHostingerMail implements EnviadorEmail {
  constructor(
    private readonly token: string,
    private readonly caixa: string,
    private readonly buscar: typeof fetch = fetch,
    private readonly base = 'https://api.mail.hostinger.com',
  ) {}
  async enviarCodigo(email: string, codigo: string): Promise<void> {
    const r = await this.buscar(`${this.base}/api/v1/mailboxes/${encodeURIComponent(this.caixa)}/send`, {
      method: 'POST',
      headers: { authorization: `Bearer ${this.token}`, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ to: [email], ...mensagemDoCodigo(codigo) }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) {
      const corpo = (await r.text().catch(() => '')).slice(0, 300);
      throw new Error(`Hostinger Mail API respondeu ${r.status}: ${corpo}`);
    }
  }
}
