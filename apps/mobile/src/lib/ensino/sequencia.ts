import { lerAcorde } from '../musicas/acorde';

/** Dois sistemas de cifra: mais que isso já é a música inteira, que tem o treino dela. */
export const MAXIMO_DE_ACORDES = 16;

/** Espaço, traço, barra de compasso, ponto e vírgula, e a vírgula que não está dentro de C7(9,13). */
const ENTRE_ACORDES = /[\s|;–—-]+|,(?![^(]*\))/;
const comMaiuscula = (acorde: string) => acorde.replace(/^[a-g]|\/[a-g]/g, (c) => c.toUpperCase());

/** A sequência que a pessoa escreveu, como numa cifra. O % repete o acorde de antes. */
export function lerSequencia(texto: string): { acordes: string[]; naoEntendi: string[] } {
  const acordes: string[] = [];
  const naoEntendi: string[] = [];
  for (const pedaco of texto.split(ENTRE_ACORDES).filter(Boolean)) {
    const acorde = pedaco === '%' ? acordes.at(-1) : comMaiuscula(pedaco);
    if (acorde && lerAcorde(acorde)) acordes.push(acorde);
    else naoEntendi.push(pedaco);
  }
  return { acordes: acordes.slice(0, MAXIMO_DE_ACORDES), naoEntendi };
}
