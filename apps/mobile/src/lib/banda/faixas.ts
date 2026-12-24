import { tr } from '@/lib/idioma';
import { fimDoAndamento, msDoCompassoDe, ondeEsta, type Andamento } from '@mgb/contratos';

/*
 * Faixas separadas (baixo, teclado, coro) seguindo o andamento. O arquivo foi gravado na ordem do mapa; quando a banda
 * repete um refrão, o som volta para o refrão do arquivo. Sem React nem som, para poder testar.
 */

/** Um trecho tocando sem corte: na hora `em` (relógio do andamento) soa o ponto `pos` do arquivo, em ms. */
export interface Corrida { em: number; pos: number; comeco: number }

/** Onde cada parte começa no arquivo, em ms. Nulo se o mapa não diz o tamanho de alguma. */
export function comecosNoArquivo(a: Pick<Andamento, 'partes' | 'bpm' | 'compasso'>, comeco: number): number[] | null {
  const compasso = msDoCompassoDe(a);
  const saida: number[] = [];
  let pos = comeco;
  for (const p of a.partes) {
    if (p.compassos === null) return null;
    saida.push(pos);
    pos += p.compassos * compasso;
  }
  return saida;
}

/** Diferença que o ouvido não separa do clique; corrigir menos do que isso só daria estalo. */
const TOLERA_MS = 25;
/** Tempo para o navegador preparar o som. */
const PREPARO_MS = 30;

/**
 * O que mudar no som agora. `olhar`: até onde olhar para a frente, em ms; precisa ser menor do que a margem dos
 * comandos, para nunca marcar um trecho que ainda pode mudar. `comeco`: ponto do arquivo em que está o primeiro tempo.
 */
export function decidirFaixa(a: Andamento, agora: number, olhar: number, comeco: number, tocando: Corrida | null):
  | { fazer: 'nada' }
  | { fazer: 'parar'; em: number }
  | { fazer: 'tocar'; corrida: Corrida } {
  const comecos = comecosNoArquivo(a, comeco);
  const l = ondeEsta(a, agora + olhar);
  if (!comecos || l.fase === 'contagem') return tocando ? { fazer: 'parar', em: agora } : { fazer: 'nada' };
  if (l.fase === 'fim') return tocando ? { fazer: 'parar', em: Math.max(agora, fimDoAndamento(a) ?? agora) } : { fazer: 'nada' };
  const certo = (hora: number) => comecos[l.parte]! + (hora - l.comeco);
  if (tocando && tocando.comeco === comeco && Math.abs(tocando.pos + (l.comeco - tocando.em) - certo(l.comeco)) <= TOLERA_MS) return { fazer: 'nada' };
  // A parte nova entra no primeiro tempo dela; quem chega no meio entra já.
  const em = Math.max(l.comeco, agora + PREPARO_MS);
  return { fazer: 'tocar', corrida: { em, pos: certo(em), comeco } };
}

export const VOLUMES = 10;
/** Volume de 0 a 10 em ganho. O ouvido não é reto: ao quadrado, o 5 soa como a metade. */
export const ganhoDe = (volume: number) => (Math.max(0, Math.min(VOLUMES, volume)) / VOLUMES) ** 2;

/** "01_Baixo-final.wav" → "Baixo final". */
export const nomeDaFaixa = (arquivo: string) =>
  arquivo.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/^\d+\s+/, '').replace(/\s+/g, ' ').trim().slice(0, 40) || tr('Faixa');
