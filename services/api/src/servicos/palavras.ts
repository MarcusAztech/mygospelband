import { randomInt } from 'node:crypto';
import type { NivelOuvido, RodadaPalavras } from '@mgb/contratos';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import { montarRodadaDePalavras } from '../conteudo/palavras.js';
import type { Banco } from '../db/cliente.js';
import { buscarProgresso } from './ensino.js';
import { instrumentosDaPessoa, ultimasDaPratica } from './pratica-livre.js';

/** Sem escolher o nível, vale o que as últimas notas pedem. As palavras das aulas que a pessoa já fez vêm mais. */
export async function rodadaDePalavras(banco: Banco, usuarioId: string, { semente = randomInt(0xffffffff), nivel }: { semente?: number; nivel?: NivelOuvido } = {}): Promise<RodadaPalavras> {
  const [{ aulas }, instrumentos, ultimas] = await Promise.all([
    buscarProgresso(banco, usuarioId), instrumentosDaPessoa(banco, usuarioId), ultimasDaPratica(banco, usuarioId, 'palavras'),
  ]);
  return montarRodadaDePalavras(semente, nivel ?? nivelDoOuvido(ultimas), { aulasFeitas: aulas.map((a) => a.aulaId), instrumentos });
}
