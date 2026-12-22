import type { Aquecimento, VozDoAquecimento } from '@mgb/contratos';
import { aquecimento, FAIXA_COMUM } from '../conteudo/aquecimento.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { minhaVoz } from './voz.js';

/** Na extensão que a pessoa mediu; sem medida, numa faixa comum para a voz pedida. */
export async function verAquecimento(banco: Banco, usuarioId: string, voz: VozDoAquecimento = 'grave'): Promise<Aquecimento> {
  const minha = await comContexto(banco, { usuarioId }, (tx) => minhaVoz(tx, usuarioId));
  return aquecimento(minha ?? FAIXA_COMUM[voz], !!minha);
}
