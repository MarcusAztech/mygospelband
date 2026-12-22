import type { ExtensaoVoz, FraseEmNumeros, NivelOuvido, RodadaNumeros } from '@mgb/contratos';
import { FAIXA_COMUM } from './aquecimento.js';
import { sorteio } from './ouvido.js';
import { lerTom } from './treino.js';

/*
 * Cantar pelo número: ler 1, 3, 5 e achar cada nota a partir da casa, sem ouvir antes.
 * As frases foram escritas para o treino, nunca copiadas de música. Sem banco: a mesma semente dá sempre a mesma rodada.
 */

const FRASES: Record<NivelOuvido, string[]> = {
  1: ['1351', '5311', '1531', '3135', '1315', '5131', '3531', '1535'],
  2: ['12321', '32123', '54321', '12345', '34531', '13243', '53423', '12354'],
  3: ['17135', '56531', '14321', '36543', '15645', '27143', '53171', '16542'],
};
const POR_RODADA = 4;

const PASSOS = { maior: [0, 2, 4, 5, 7, 9, 11], menor: [0, 2, 3, 5, 7, 8, 10] };
const TONS_COMUNS = ['C', 'D', 'E', 'F', 'G', 'A'];
const TODOS_OS_TONS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const FALADAS: Record<string, string> = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };

/** Achar a nota já dá trabalho: sobra isto nas pontas da voz, sempre que der. O agudo cansa mais. */
const FOLGA_GRAVE = 2, FOLGA_AGUDO = 3;

export interface TomDaMusica { musica: string | null; tom: string; /** A pessoa pediu para começar por ela. */ pedida?: boolean }
type Lido = TomDaMusica & NonNullable<ReturnType<typeof lerTom>>;

const ler = (m: TomDaMusica): Lido[] => { const lido = lerTom(m.tom); return lido ? [{ ...m, ...lido }] : []; };
const passosDe = ({ menor }: Lido) => (menor ? PASSOS.menor : PASSOS.maior);
/** O 7 fica logo abaixo do 1, que é para onde ele puxa. */
const semitons = (tom: Lido, frase: string) => [...frase].map((n) => passosDe(tom)[Number(n) - 1]! - (n === '7' ? 12 : 0));

interface Lugar { tom: Lido; frase: string; base: number; folga: number; sobra: number }

/** A oitava em que a frase fica mais longe das pontas da voz. `folga` e `sobra` negativas dizem quanto falta. */
function lugar(tom: Lido, frase: string, voz: ExtensaoVoz): Lugar {
  const passos = semitons(tom, frase);
  const [baixo, alto] = [Math.min(...passos), Math.max(...passos)];
  return Array.from({ length: 6 }, (_, i) => {
    const base = 24 + 12 * i + tom.tonica;
    const [grave, agudo] = [base + baixo - voz.grave, voz.aguda - (base + alto)];
    return { tom, frase, base, folga: Math.min(grave - FOLGA_GRAVE, agudo - FOLGA_AGUDO), sobra: Math.min(grave, agudo) };
  }).reduce((a, b) => (b.folga > a.folga ? b : a));
}

/** O primeiro com folga; depois, o primeiro que cabe. */
const escolher = (lugares: Lugar[]) => lugares.find((l) => l.folga >= 0) ?? lugares.find((l) => l.sobra >= 0);

function escrever({ tom, frase, base }: Lugar, i: number): FraseEmNumeros {
  const nome = `${FALADAS[tom.tom[0]!]}${tom.tom[1] === '#' ? '#' : tom.tom[1] === 'b' ? '♭' : ''}`;
  return {
    id: `n${i + 1}`, tom: tom.tom, tomFalado: `${nome} ${tom.menor ? 'menor' : 'maior'}`, musica: tom.musica,
    casa: [0, 2, 4].map((g) => base + passosDe(tom)[g]!),
    numeros: [...frase].map(Number), notas: semitons(tom, frase).map((s) => base + s),
  };
}

export function montarRodadaDeNumeros(musicas: TomDaMusica[], medida: ExtensaoVoz | null, semente: number, nivel: NivelOuvido): RodadaNumeros {
  const voz = medida ?? FAIXA_COMUM.grave;
  const embaralhar = sorteio(semente);
  let frases = embaralhar(FRASES[nivel]);
  const feitas: Lugar[] = [];
  const usar = (l: Lugar) => { feitas.push(l); frases = frases.filter((f) => f !== l.frase); };

  // Cada música fica com uma frase que cabe na voz no tom dela; sem nenhuma, a música sai.
  for (const tom of embaralhar(musicas.flatMap(ler)).sort((a, b) => Number(!!b.pedida) - Number(!!a.pedida))) {
    const achado = feitas.length < POR_RODADA && escolher(frases.map((f) => lugar(tom, f, voz)));
    if (achado) usar(achado);
  }
  const comuns = embaralhar(TONS_COMUNS).flatMap((tom) => ler({ musica: null, tom }));
  const todos = TODOS_OS_TONS.flatMap((tom) => ler({ musica: null, tom }));
  while (feitas.length < POR_RODADA) {
    const frase = frases[0]!;
    // Um tom por vez, para a casa mudar de lugar.
    comuns.push(comuns.shift()!);
    const lugares = todos.map((t) => lugar(t, frase, voz));
    usar(escolher(comuns.map((t) => lugar(t, frase, voz))) ?? lugares.reduce((a, b) => (b.sobra > a.sobra ? b : a)));
  }
  return { nivel, medida: !!medida, frases: feitas.map(escrever) };
}
