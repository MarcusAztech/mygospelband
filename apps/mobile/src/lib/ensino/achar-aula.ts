import type { InstrumentoEnsino, Trilha } from '@mgb/contratos';
import type { Href } from 'expo-router';
import { simples } from '../musicas/dados';
import { INSTRUMENTOS_ENSINO } from './instrumentos';
import { RAPIDOS } from './treinos-rapidos';

export interface AchadoNaEscola { chave: string; nome: string; onde: string; rota: Href; aulaId: string | null }

/** Com uma letra só, quase tudo aparece. */
const MINIMO_DE_LETRAS = 2;

/** Aulas e treinos rápidos em que cada palavra da busca aparece. O nome vale mais que o módulo, e o instrumento da pessoa vem antes. */
export function acharNaEscola(trilhas: Trilha[], busca: string, meus: InstrumentoEnsino[]): AchadoNaEscola[] {
  const b = simples(busca);
  if (b.length < MINIMO_DE_LETRAS) return [];
  const palavras = b.split(/\s+/);
  const tem = (texto: string) => palavras.every((p) => simples(texto).includes(p));
  const aulas = trilhas.flatMap((t) => t.modulos.flatMap((m) => m.aulas.map((a) => {
    const { rotulo } = INSTRUMENTOS_ENSINO[t.instrumento];
    const peso = (tem(a.titulo) ? 0 : tem(`${a.titulo} ${rotulo}`) ? 1 : 2) * 2 + (meus.includes(t.instrumento) ? 0 : 1);
    return { peso, tudo: `${a.titulo} ${m.titulo} ${rotulo}`, achado: { chave: a.id, nome: a.titulo, onde: `${rotulo} · ${m.titulo} · ${a.minutos} min`, rota: `/aula/${a.id}`, aulaId: a.id } as AchadoNaEscola };
  })));
  const rapidos = Object.entries(RAPIDOS).map(([tipo, { nome, explica, rota }]) => (
    { peso: tem(nome) ? 0 : 4, tudo: `${nome} ${explica}`, achado: { chave: tipo, nome, onde: 'Treino rápido', rota, aulaId: null } as AchadoNaEscola }));
  return [...aulas, ...rapidos].filter((x) => tem(x.tudo)).sort((x, y) => x.peso - y.peso).map((x) => x.achado);
}
