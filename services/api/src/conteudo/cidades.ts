import type { Cidade, Posicao } from '@mgb/contratos';
import { DADOS_CIDADES } from './cidades-dados.js';

export interface CidadeComLugar extends Cidade, Posicao { chave: string }

export const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const CIDADES: CidadeComLugar[] = DADOS_CIDADES.split('\n').map((l) => {
  const [id, nome, uf, lat, lon] = l.split('|') as [string, string, string, string, string];
  return { id: Number(id), nome, uf, lat: Number(lat), lon: Number(lon), chave: semAcento(nome) };
});
const POR_ID = new Map(CIDADES.map((c) => [c.id, c]));

export const cidadePorId = (id: number) => POR_ID.get(id);
export const soCidade = ({ id, nome, uf }: Cidade): Cidade => ({ id, nome, uf });

/** "sao jose sp" acha São José dos Campos, SP. Começo do nome antes do meio. */
export function buscarCidades(termo: string, limite = 10): Cidade[] {
  let t = semAcento(termo);
  const uf = / ([a-z]{2})$/.exec(t)?.[1]?.toUpperCase();
  const comUf = uf && CIDADES.some((c) => c.uf === uf) ? uf : null;
  const inteiro = t;
  if (comUf) t = t.slice(0, -3);
  if (t.length < 2) return [];
  const nota = (c: CidadeComLugar) => (c.chave === t || c.chave === inteiro ? 0 : c.chave.startsWith(t) ? 1 : c.chave.includes(` ${t}`) ? 2 : 9);
  return CIDADES.map((c) => ({ c, n: comUf && c.uf !== comUf && !c.chave.startsWith(inteiro) ? 9 : nota(c) })).filter((x) => x.n < 9)
    .sort((a, b) => a.n - b.n || a.c.nome.localeCompare(b.c.nome, 'pt-BR')).slice(0, limite).map((x) => soCidade(x.c));
}

export function cidadeMaisPerto(p: Posicao): Cidade {
  const escala = Math.cos((p.lat * Math.PI) / 180);
  const d = (c: Posicao) => (c.lat - p.lat) ** 2 + ((c.lon - p.lon) * escala) ** 2;
  return soCidade(CIDADES.reduce((melhor, c) => (d(c) < d(melhor) ? c : melhor)));
}

/** Centro de um quadrado de 0,02 grau (uns 2 km). O lugar exato não é guardado em lugar nenhum. */
export function arredondarPosicao(p: Posicao): Posicao {
  const q = (n: number) => Math.round((Math.floor(n / 0.02) * 0.02 + 0.01) * 1000) / 1000;
  return { lat: q(p.lat), lon: q(p.lon) };
}
