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
export class EnviadorSmtp implements EnviadorEmail {
  private readonly transporte;
  constructor(url: string, private readonly remetente: string) {
    this.transporte = nodemailer.createTransport(url);
  }
  async enviarCodigo(email: string, codigo: string): Promise<void> {
    await this.transporte.sendMail({
      from: this.remetente,
      to: email,
      subject: `${codigo} é o seu código do MyGospelBand`,
      text: `Seu código para entrar no MyGospelBand é ${codigo}.\n\nEle vale por 10 minutos. Se não foi você que pediu, pode ignorar este e-mail.`,
    });
  }
}
