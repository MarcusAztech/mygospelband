import nodemailer from 'nodemailer';

/** Um e-mail em texto simples (o mesmo texto serve para qualquer leitor de e-mail). */
import { emTres, type Idioma } from '../servicos/pagina.js';

export interface Mensagem {
  para: string;
  assunto: string;
  texto: string;
  /** Com os dois, o envio troca `assunto` e `texto` pelo idioma guardado dessa pessoa (idioma/email.ts). */
  usuarioId?: string;
  em?: (idioma: 'es' | 'en') => { assunto: string; texto: string };
}

export interface EnviadorEmail {
  enviarCodigo(email: string, codigo: string, idioma?: Idioma): Promise<void>;
  /** Avisos (escala, lembrete). */
  enviar(m: Mensagem): Promise<void>;
}

function mensagemDoCodigo(email: string, codigo: string, idioma: Idioma): Mensagem {
  const t = emTres(idioma);
  return {
    para: email,
    assunto: t(`${codigo} é o seu código do MyGospelBand`, `${codigo} es tu código de MyGospelBand`, `${codigo} is your MyGospelBand code`),
    texto: t(`Seu código para entrar no MyGospelBand é ${codigo}.\n\nEle vale por 10 minutos. Se não foi você que pediu, pode ignorar este e-mail.`,
      `Tu código para entrar en MyGospelBand es ${codigo}.\n\nVale por 10 minutos. Si no lo pediste, puedes ignorar este correo.`,
      `Your code to sign in to MyGospelBand is ${codigo}.\n\nIt is valid for 10 minutes. If you didn't ask for it, you can ignore this email.`),
  };
}

/** Base comum: o código de login é só mais uma mensagem. */
abstract class EnviadorBase implements EnviadorEmail {
  abstract enviar(m: Mensagem): Promise<void>;
  enviarCodigo(email: string, codigo: string, idioma: Idioma = 'pt'): Promise<void> {
    return this.enviar(mensagemDoCodigo(email, codigo, idioma));
  }
}

/**
 * Para desenvolvimento: escreve a mensagem no log da API em vez de mandar e-mail.
 */
export class EnviadorConsole extends EnviadorBase {
  constructor(private readonly log: (msg: string) => void = console.log) { super(); }
  async enviar(m: Mensagem): Promise<void> {
    this.log(`[e-mail de desenvolvimento] para ${m.para}: ${m.assunto}\n${m.texto}`);
  }
}

/**
 * Envio de verdade por SMTP (Hostinger, Resend, Amazon SES etc.).
 * EMAIL_SMTP_URL no formato smtps://usuario:senha@servidor:465
 */
export class EnviadorSmtp extends EnviadorBase {
  private readonly transporte;
  constructor(url: string, private readonly remetente: string) {
    super();
    this.transporte = nodemailer.createTransport(url);
  }
  async enviar(m: Mensagem): Promise<void> {
    await this.transporte.sendMail({ from: this.remetente, to: m.para, subject: m.assunto, text: m.texto });
  }
}

/**
 * Envio pela API de e-mail da Hostinger, com um token restrito a uma caixa
 * (não precisa da senha da caixa). O remetente é a própria caixa.
 * POST https://api.mail.hostinger.com/api/v1/mailboxes/{caixa}/send
 */
export class EnviadorHostingerMail extends EnviadorBase {
  constructor(
    private readonly token: string,
    private readonly caixa: string,
    private readonly buscar: typeof fetch = fetch,
    private readonly base = 'https://api.mail.hostinger.com',
  ) { super(); }
  async enviar(m: Mensagem): Promise<void> {
    const r = await this.buscar(`${this.base}/api/v1/mailboxes/${encodeURIComponent(this.caixa)}/send`, {
      method: 'POST',
      headers: { authorization: `Bearer ${this.token}`, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ to: [m.para], subject: m.assunto, text: m.texto }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) {
      const corpo = (await r.text().catch(() => '')).slice(0, 300);
      throw new Error(`Hostinger Mail API respondeu ${r.status}: ${corpo}`);
    }
  }
}
