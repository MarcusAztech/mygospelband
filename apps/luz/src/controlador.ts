import { z } from 'zod';
import { erroNoRefletor, seBatem, type Refletor } from './artnet.js';

/**
 * Controlador de luz do MyGospelBand (ADR 0006). Ele conta sozinho que luzes tem, em `GET /mgb/luz`,
 * e recebe a luz por Art-Net como qualquer conversor: ninguém digita canal nem modelo.
 */
export const Descricao = z.object({
  tipo: z.literal('mygospelband-luz'),
  versao: z.literal(1),
  nome: z.string().min(1).max(60),
  luzes: z.array(z.object({
    nome: z.string().min(1).max(60),
    universo: z.number().int(),
    canal: z.number().int(),
    canais: z.string(),
    /** 1 num refletor; numa fita, em quantos pedaços seguidos ela se divide. */
    trechos: z.number().int().min(1).max(170).default(1),
  })).min(1).max(64),
});
export type Descricao = z.infer<typeof Descricao>;

/** Pergunta ao controlador que luzes ele tem. O endereço pode ter porta. */
export async function lerControlador(endereco: string): Promise<{ nome: string; refletores: Refletor[] }> {
  const u = new URL(`http://${endereco}`);
  let dados: unknown;
  try {
    const r = await fetch(`${u.origin}/mgb/luz`, { signal: AbortSignal.timeout(4000), redirect: 'error' });
    dados = await r.json();
  } catch {
    throw new Error(`Não achei um controlador em ${endereco}. Confira o IP e se o computador está na mesma rede.`);
  }
  const lido = Descricao.safeParse(dados);
  if (!lido.success) throw new Error('Esse aparelho respondeu, mas não como um controlador de luz do MyGospelBand.');
  const refletores = lido.data.luzes.map((l): Refletor => ({ ...l, ip: u.hostname, controlador: u.host }));
  refletores.forEach((r, i) => {
    const erro = erroNoRefletor(r) ?? (refletores.slice(0, i).some((o) => seBatem(o, r)) ? 'Os canais dela batem com os de outra luz.' : null);
    if (erro) throw new Error(`O controlador descreveu errado a luz "${r.nome}". ${erro}`);
  });
  return { nome: lido.data.nome, refletores };
}
