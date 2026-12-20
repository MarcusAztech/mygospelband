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
