import { tr } from '@/lib/idioma';
import { type Clave, midiEscrito, type NotaEscrita } from '@mgb/contratos';
import { posicao, suplementares } from './ler-notas';

/** O que se cantou, escrito na pauta. Só a altura das notas, sem o tempo. Sem React, para poder testar. */

export interface MelodiaEscrita { clave: Clave; linhas: NotaEscrita[][] }

const POR_LINHA = 6;
const BRANCAS = [0, 2, 4, 5, 7, 9, 11];
const LETRAS = 'CDEFGAB';
const MAIOR = [0, 2, 4, 5, 7, 9, 11];
/** O sétimo grau vem duas vezes: o da escala e o que prepara a volta para casa. */
const MENOR: [grau: number, semitons: number][] = [[0, 0], [1, 2], [2, 3], [3, 5], [4, 7], [5, 8], [6, 10], [6, 11]];
const COM_BEMOL = ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Dm', 'Gm', 'Cm', 'Fm', tr('Bbm'), tr('Ebm')];

type Grafia = { letra: number; acidente: NotaEscrita['acidente'] };

/** Como se escreve cada uma das doze notas no tom. As de fora do tom seguem o sinal dele. */
function grafias(tom: string | undefined): Grafia[] {
  const bemol = !!tom && COM_BEMOL.includes(tom);
  const doze = Array.from({ length: 12 }, (_, classe): Grafia => {
    const branca = BRANCAS.indexOf(classe);
    return branca >= 0 ? { letra: branca, acidente: 0 } : bemol ? { letra: BRANCAS.indexOf(classe + 1), acidente: -1 } : { letra: BRANCAS.indexOf(classe - 1), acidente: 1 };
  });
  if (!tom) return doze;
  const casa = LETRAS.indexOf(tom[0]!);
  const raiz = BRANCAS[casa]! + (tom[1] === '#' ? 1 : tom[1] === 'b' ? -1 : 0);
  const degraus = tom.endsWith('m') ? MENOR : MAIOR.map((s, grau): [number, number] => [grau, s]);
  for (const [grau, semitons] of degraus) {
    const letra = (casa + grau) % 7, classe = (raiz + semitons + 12) % 12;
    // De -6 a 5: quanto a nota se afasta da tecla branca de mesma letra.
    const acidente = ((classe - BRANCAS[letra]! + 18) % 12) - 6;
    // Dobrado sustenido não se escreve aqui: fica a tecla branca de mesmo som.
    if (acidente === -1 || acidente === 0 || acidente === 1) doze[classe] = { letra, acidente };
  }
  return doze;
}

function escrita(nota: number, doze: Grafia[]): NotaEscrita {
  const { letra, acidente } = doze[nota % 12]!;
  const passo = (Math.floor(nota / 12) - 1) * 7 + letra;
  // O Dó♭ e o Si# são escritos na oitava vizinha da que soam.
  const sobra = nota - midiEscrito({ passo, acidente });
  return { passo: passo + (sobra / 12) * 7, acidente };
}

export function melodiaNaPauta(notas: number[], tom?: string): MelodiaEscrita {
  const doze = grafias(tom);
  const escritas = notas.map((n) => escrita(n, doze));
  const extras = (clave: Clave) => escritas.reduce((s, n) => s + suplementares(posicao(n, clave)).length, 0);
  const clave = extras('fa') < extras('sol') ? 'fa' : 'sol';
  const quantas = Math.ceil(notas.length / POR_LINHA);
  const linhas = Array.from({ length: quantas }, (_, i) => escritas.slice(Math.ceil((i * notas.length) / quantas), Math.ceil(((i + 1) * notas.length) / quantas)));
  return { clave, linhas };
}
