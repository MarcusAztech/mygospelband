import { tr } from '@/lib/idioma';
import type { Exercicio } from '@mgb/contratos';
import { type avaliarAcompanhamento, type avaliarCanto, type avaliarMusica, type Estado, nomeNota, notaDaCorda, TOLERANCIA_MS } from './avaliacao';
import { NOME_PECA } from './bateria';
import { medida, medidaDoExercicio } from './compasso';

/** Mapa de erros: o que aconteceu em cada nota ou golpe, para a pessoa ver onde treinar. Sem React, para poder testar. */

export type EstadoPonto = 'certo' | 'cedo' | 'tarde' | 'faltou' | 'errado' | 'acima' | 'abaixo';
export interface Ponto { rotulo: string; estado: EstadoPonto; detalhe?: string }
export interface Grupo { titulo: string; pontos: Ponto[] }

type De<T extends Exercicio['tipo']> = Extract<Exercicio, { tipo: T }>;
/** Erro em ms de cada golpe; nulo se ele não veio. */
type Desvios = (number | null)[];

/** Parte com esta nota ou mais já está firme e não aparece no mapa da música. */
const PARTE_FIRME = 90;
const CANTO_CERTO = 70;

export function noTempo(rotulo: string, desvio: number | null): Ponto {
  if (desvio === null) return { rotulo, estado: 'faltou' };
  const ms = Math.round(Math.abs(desvio));
  return ms <= TOLERANCIA_MS ? { rotulo, estado: 'certo' } : { rotulo, estado: desvio < 0 ? 'cedo' : 'tarde', detalhe: `${ms} ms` };
}

export function mapaDaSequencia(ex: De<'notas' | 'acorde' | 'progressao' | 'cordas' | 'cifras'>, { tropecos }: Pick<Estado, 'tropecos'>, nome = nomeNota): Grupo[] {
  const rotulos = ex.tipo === 'notas' ? ex.notas.map(nome)
    : ex.tipo === 'cordas' ? ex.notas.map((n) => nome(notaDaCorda(ex.afinacao, n.corda, n.casa)))
      : ex.tipo === 'acorde' ? [ex.nome] : ex.acordes.map((a) => a.nome);
  return [{ titulo: '', pontos: rotulos.map((rotulo, i) => (tropecos[i] ? { rotulo, estado: 'errado', detalhe: tropecos[i] } : { rotulo, estado: 'certo' })) }];
}

export function mapaDeGolpes(ex: De<'batida' | 'levada'>, desvios: Desvios): Grupo[] {
  const m = medidaDoExercicio(ex);
  const ponto = (tempo: number, i: number) => {
    const passo = Math.round(tempo * m.passosPorTempo);
    const numero = String(m.numero(passo));
    const rotulo = m.rotulos[passo % m.passosPorCompasso]!;
    // Fora do número, ele vem junto: "2e".
    return noTempo(rotulo === numero ? numero : numero + rotulo, desvios[i] ?? null);
  };
  if (ex.tipo === 'batida') return [{ titulo: '', pontos: ex.golpes.map((g, i) => ponto(g.tempo, i)) }];
  return [...new Set(ex.golpes.map((g) => g.peca))].map((peca) => ({
    titulo: NOME_PECA[peca], pontos: ex.golpes.flatMap((g, i) => (g.peca === peca ? [ponto(g.tempo, i)] : [])),
  }));
}

export const mapaDeRitmo = (desvios: Desvios): Grupo[] => [{ titulo: '', pontos: desvios.map((d, i) => noTempo(String(i + 1), d)) }];

export const mapaDeAcordes = (acordes: { nome: string }[], porAcorde: ReturnType<typeof avaliarAcompanhamento>['porAcorde']): Grupo[] =>
  [{ titulo: '', pontos: acordes.map(({ nome }, i) => {
    const a = porAcorde[i]!;
    return a.problema && a.desvio !== null ? { rotulo: nome, estado: 'errado', detalhe: a.problema } : noTempo(nome, a.desvio);
  }) }];

/** Um ponto por compasso, com o pior golpe dele. */
export function mapaDaMusica(ex: De<'musica'>, r: Pick<ReturnType<typeof avaliarMusica>, 'porParte' | 'desvios'>): Grupo[] {
  const m = medida(ex.compasso);
  const temposDoCompasso = m.passosPorCompasso / m.passosPorTempo;
  return ex.partes.flatMap((parte, k) => {
    const nota = r.porParte[k]?.nota ?? null;
    if (nota === null || nota >= PARTE_FIRME) return [];
    const fim = ex.partes[k + 1]?.tempo ?? ex.tempos;
    const compassos = new Map<number, number | null>();
    // Quem parou no meio só tem os desvios dos golpes até ali.
    ex.golpes.slice(0, r.desvios.length).forEach((g, i) => {
      if (g.tempo < parte.tempo || g.tempo >= fim) return;
      const c = Math.floor((g.tempo - parte.tempo) / temposDoCompasso + 0.01);
      const d = r.desvios[i]!;
      const pior = compassos.get(c);
      if (pior === undefined || (pior !== null && (d === null || Math.abs(d) > Math.abs(pior)))) compassos.set(c, d);
    });
    return [{ titulo: tr('{0}, por compasso', parte.nome), pontos: [...compassos].map(([c, d]) => noTempo(String(c + 1), d)) }];
  });
}

export const mapaDeCanto = (notas: number[], r: Pick<ReturnType<typeof avaliarCanto>, 'porNota' | 'centsPorNota'>, numeros?: number[]): Grupo[] =>
  [{ titulo: '', pontos: notas.map((n, i) => {
    const cents = r.centsPorNota[i] ?? null;
    return { rotulo: numeros ? String(numeros[i]) : nomeNota(n), estado: cents === null ? 'faltou' : r.porNota[i]! >= CANTO_CERTO ? 'certo' : cents > 0 ? 'acima' : 'abaixo' };
  }) }];

export const NOMES_ESTADO: Record<EstadoPonto, [string, string]> = {
  certo: [tr('certo'), tr('certos')], cedo: [tr('adiantado'), tr('adiantados')], tarde: [tr('atrasado'), tr('atrasados')], faltou: [tr('faltou'), tr('faltaram')],
  errado: [tr('com erro'), tr('com erro')], acima: [tr('acima do tom'), tr('acima do tom')], abaixo: [tr('abaixo do tom'), tr('abaixo do tom')],
};

export function contagem(grupos: Grupo[]): { estado: EstadoPonto; frase: string }[] {
  const todos = grupos.flatMap((g) => g.pontos);
  return (Object.keys(NOMES_ESTADO) as EstadoPonto[]).flatMap((estado) => {
    const n = todos.filter((p) => p.estado === estado).length;
    return n ? [{ estado, frase: `${n} ${NOMES_ESTADO[estado][n === 1 ? 0 : 1]}` }] : [];
  });
}
export const resumoDoMapa = (grupos: Grupo[]) => contagem(grupos).map((c) => c.frase).join(', ');
export const temErro = (grupos: Grupo[]) => grupos.some((g) => g.pontos.some((p) => p.estado !== 'certo'));
