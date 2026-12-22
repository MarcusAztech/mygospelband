import type { NivelOuvido, PerguntaIntervalo, RodadaIntervalos } from '@mgb/contratos';
import { sorteio } from './ouvido.js';

/*
 * Treino de ouvir a distância entre duas notas, a base da segunda voz e de tirar música de ouvido.
 * Sem banco: a mesma semente dá sempre a mesma rodada.
 */

/** Por semitons, de 1 a 12: o nome, quantas letras anda e um jeito de lembrar que vale subindo, descendo e junto. */
const INTERVALOS: Record<number, { nome: string; letras: number; feminino: boolean; lembrar: string }> = {
  1: { nome: 'Meio tom', letras: 1, feminino: false, lembrar: 'São vizinhas, como a última e a penúltima nota da escala maior' },
  2: { nome: 'Um tom', letras: 1, feminino: false, lembrar: 'É o primeiro passo da escala: Dó e Ré' },
  3: { nome: 'Terça menor', letras: 2, feminino: true, lembrar: 'São as duas primeiras notas do acorde menor' },
  4: { nome: 'Terça maior', letras: 2, feminino: true, lembrar: 'São as duas primeiras notas do acorde maior' },
  5: { nome: 'Quarta', letras: 3, feminino: true, lembrar: 'É a distância entre as duas cordas mais grossas do violão' },
  6: { nome: 'Trítono', letras: 3, feminino: false, lembrar: 'São três tons inteiros, e soa inquieto' },
  7: { nome: 'Quinta', letras: 4, feminino: true, lembrar: 'São as duas notas do power chord, aberto e firme' },
  8: { nome: 'Sexta menor', letras: 5, feminino: true, lembrar: 'É meio tom maior que a quinta' },
  9: { nome: 'Sexta maior', letras: 5, feminino: true, lembrar: 'É um tom maior que a quinta' },
  10: { nome: 'Sétima menor', letras: 6, feminino: true, lembrar: 'É um tom menor que a oitava' },
  11: { nome: 'Sétima maior', letras: 6, feminino: true, lembrar: 'É meio tom menor que a oitava, e quase encosta nela' },
  12: { nome: 'Oitava', letras: 7, feminino: true, lembrar: 'É a mesma nota em outra altura' },
};

type Sentido = PerguntaIntervalo['sentido'];
const PERGUNTAS = 8;
const NIVEIS: Record<NivelOuvido, { distancias: number[]; sentidos: Sentido[]; opcoes: number }> = {
  1: { distancias: [2, 4, 7, 12], sentidos: ['sobe'], opcoes: 3 },
  2: { distancias: [1, 2, 3, 4, 5, 7, 12], sentidos: ['sobe', 'desce'], opcoes: 4 },
  3: { distancias: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], sentidos: ['sobe', 'desce', 'juntas'], opcoes: 4 },
};

const LETRAS = ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si'];
const ALTURAS = [0, 2, 4, 5, 7, 9, 11];
const resto = (n: number, m: number) => ((n % m) + m) % m;
/** Só notas naturais começam, de Dó a Ré da oitava seguinte: assim nenhum nome sai com dois sustenidos. */
const DE_BAIXO = [48, 50, 52, 53, 55, 57, 59, 60, 62, 64];
const DE_CIMA = DE_BAIXO.map((n) => n + 12);

/** O nome das duas notas. A letra acompanha a distância (uma terça de Dó é Mi ou Mi♭, nunca Ré#). `semitons` negativo desce. */
export function entreNotas(base: number, semitons: number): [string, string] {
  const letra = ALTURAS.indexOf(resto(base, 12));
  const { letras } = INTERVALOS[Math.abs(semitons)]!;
  const escrever = (quantas: number) => {
    const nova = resto(letra + Math.sign(semitons) * quantas, 7);
    const acidente = resto(base + semitons - ALTURAS[nova]! + 6, 12) - 6;
    return { nome: `${LETRAS[nova]}${acidente > 0 ? '#' : acidente < 0 ? '♭' : ''}`, acidente: Math.abs(acidente) };
  };
  const nota = escrever(letras);
  // O trítono é quarta aumentada ou quinta diminuta: fica a escrita mais simples.
  const outra = Math.abs(semitons) === 6 ? escrever(letras + 1) : nota;
  return [LETRAS[letra]!, (outra.acidente < nota.acidente ? outra : nota).nome];
}

function explicar(base: number, sentido: Sentido, semitons: number): string {
  const { nome, feminino, lembrar } = INTERVALOS[semitons]!;
  const [a, b] = entreNotas(base, sentido === 'desce' ? -semitons : semitons);
  const artigo = semitons <= 2 ? '' : feminino ? 'uma ' : 'um ';
  return `Era ${artigo}${nome.toLowerCase()}: de ${a} a ${b}. ${lembrar}.`;
}

export function montarRodadaDeIntervalos(semente: number, nivel: NivelOuvido): RodadaIntervalos {
  const embaralhar = sorteio(semente);
  const { distancias, sentidos, opcoes } = NIVEIS[nivel];
  const certas: number[] = [];
  while (certas.length < PERGUNTAS) {
    const volta = embaralhar(distancias);
    // Na virada de uma volta para a outra, a mesma distância não pode sair duas vezes seguidas.
    certas.push(...(volta[0] === certas.at(-1) ? volta.reverse() : volta));
  }
  const vezes = embaralhar(Array.from({ length: PERGUNTAS }, (_, i) => sentidos[i % sentidos.length]!));
  return {
    nivel,
    perguntas: certas.slice(0, PERGUNTAS).map((certa, i) => {
      const sentido = vezes[i]!;
      const base = embaralhar(sentido === 'desce' ? DE_CIMA : DE_BAIXO)[0]!;
      const outras = embaralhar(distancias.filter((d) => d !== certa));
      // No difícil, a vizinha sempre está entre as opções: é com ela que o ouvido se confunde.
      if (nivel === 3) outras.sort((a, b) => Number(Math.abs(b - certa) === 1) - Number(Math.abs(a - certa) === 1));
      const lista = [certa, ...outras.slice(0, opcoes - 1)].sort((a, b) => a - b);
      return {
        id: `i${i + 1}`, base, sentido, certa: lista.indexOf(certa),
        opcoes: lista.map((semitons) => ({ semitons, rotulo: INTERVALOS[semitons]!.nome })),
        explicacao: explicar(base, sentido, certa),
      };
    }),
  };
}
