import Anthropic from '@anthropic-ai/sdk';
import type { TrocaComProfessor } from '@mgb/contratos';

export interface PedidoAoProfessor {
  instrucoes: string;
  anteriores: TrocaComProfessor[];
  pergunta: string;
}
export interface RespostaDaIA {
  /** Nulo quando a IA se recusou a responder. */
  texto: string | null;
  tokensEntrada: number;
  tokensSaida: number;
}
/** Quem responde. Os testes trocam para não usar a internet. */
export interface ProfessorIA {
  perguntar(pedido: PedidoAoProfessor): Promise<RespostaDaIA>;
}

/** Não leva a mensagem da API: só o código, para o log. */
export class ProfessorForaDoAr extends Error {
  constructor(readonly codigo?: number) {
    super(`O professor de IA não respondeu (${codigo ?? 'sem conexão'}).`);
  }
}

export class ProfessorClaude implements ProfessorIA {
  private readonly cliente: Anthropic;

  constructor(chave: string, rede?: typeof fetch) {
    this.cliente = new Anthropic({ apiKey: chave, timeout: 45_000, maxRetries: 1, fetch: rede });
  }

  async perguntar({ instrucoes, anteriores, pergunta }: PedidoAoProfessor): Promise<RespostaDaIA> {
    try {
      const r = await this.cliente.beta.messages.create({
        model: 'claude-opus-5-6',
        // Conta também o raciocínio. A resposta curta vem das instruções; isto é o teto de custo de cada pergunta.
        max_tokens: 4000,
        output_config: { effort: 'low' },
        // Se o filtro de segurança recusar por engano, a própria API tenta outro modelo.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: instrucoes,
        messages: [
          ...anteriores.flatMap((t) => [{ role: 'user' as const, content: t.pergunta }, { role: 'assistant' as const, content: t.resposta }]),
          { role: 'user', content: pergunta },
        ],
      });
      const texto = r.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('').trim();
      return { texto: r.stop_reason === 'refusal' ? null : texto || null, tokensEntrada: r.usage.input_tokens, tokensSaida: r.usage.output_tokens };
    } catch (erro) {
      if (erro instanceof Anthropic.APIError) throw new ProfessorForaDoAr(erro.status);
      throw erro;
    }
  }
}
