import type { ParDeAcordes } from '@mgb/contratos';
import { formaNoViolao, lerAcorde } from '../musicas/acorde';

/** As trocas de acorde de uma gravação que o app ouviu, para o treino de um minuto. Sem tela. */

const MAIS_TROCAS = 4;
const SIMPLES = /^[A-G][#b]?m?$/;

/** O treino só tem maior e menor. O que não vira nenhum dos dois fica de fora. */
function simples(nome: string): string | null {
  if (!lerAcorde(nome) || /dim|°|º|ø|aug|\+|\(?b5/.test(nome)) return null;
  const [, raiz, menor] = /^([A-G][#b]?)(m(?!aj))?/.exec(nome)!;
  return `${raiz}${menor ?? ''}`;
}

export interface TrocaOuvida { de: string; para: string; vezes: number }

export function trocasOuvidas(compassos: readonly { acordes: readonly { nome: string }[] }[]): TrocaOuvida[] {
  const trocas = new Map<string, TrocaOuvida>();
  let de: string | null = null;
  for (const { nome } of compassos.flatMap((c) => c.acordes)) {
    const para = simples(nome);
    if (de && para && de !== para) {
      const chave = [de, para].sort().join();
      const ja = trocas.get(chave);
      if (ja) ja.vezes += 1;
      else trocas.set(chave, { de, para, vezes: 1 });
    }
    // Depois de um acorde que ficou de fora, a troca seguinte não é a que a música pede.
    de = para;
  }
  return [...trocas.values()].sort((a, b) => b.vezes - a.vezes).slice(0, MAIS_TROCAS);
}

export const escreverPares = (pares: readonly Pick<TrocaOuvida, 'de' | 'para'>[]): string => pares.map((p) => `${p.de}-${p.para}`).join(',');

/** O endereço pode vir de qualquer lugar: só entra par que o app sabe desenhar. */
export function lerPares(texto: string | undefined): ParDeAcordes[] {
  const lado = (nome = '') => {
    const lido = SIMPLES.test(nome) ? lerAcorde(nome) : null;
    const casas = lido && formaNoViolao(lido);
    return casas ? { nome, casas } : null;
  };
  return (texto ?? '').split(',').slice(0, MAIS_TROCAS).flatMap((par) => {
    const [de, para] = par.split('-').map(lado);
    // O recorde quem sabe é o servidor, e ele responde quando a pessoa termina.
    return de && para && de.nome !== para.nome ? [{ de, para, musica: null, recorde: null, ultima: null, vezes: 1 }] : [];
  });
}
