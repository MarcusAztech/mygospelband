import { tr } from '@/lib/idioma';
import type { DedosNasTeclas } from './dedos-do-acorde';
import { ehPreta, fileirasDe } from './teclas';

const BRANCA = 12;
const ALTURA = 44;
const PRETA = 7.5;
const ALTURA_DA_PRETA = 27;
const RAIO = 2.8;
/** Com o número dentro, a bolinha precisa crescer. */
const RAIO_COM_DEDO = 3.7;
const LETRA_DO_DEDO = 6;
const DO_CENTRAL = 60;
/** Quantas brancas o nome dele ocupa. */
const TECLAS_DO_NOME = 4;

/** O teclado com as notas marcadas, para a página impressa. Só números saem daqui, então vai direto para o HTML. */
export function desenhoDasTeclas(notas: number[], dedos: DedosNasTeclas | null = null): string {
  const { de, ate } = fileirasDe(notas, Infinity)[0]!;
  const teclas = Array.from({ length: ate - de + 1 }, (_, i) => de + i);
  const brancas = teclas.filter((n) => !ehPreta(n));
  // A preta fica no encontro das duas brancas vizinhas.
  const x = (n: number) => (ehPreta(n) ? brancas.indexOf(n + 1) * BRANCA : (brancas.indexOf(n) + 0.5) * BRANCA) + 1;
  const tem = new Set(notas);
  const bolinha = (n: number) => {
    if (!tem.has(n)) return '';
    const dedo = dedos?.[n], y = ehPreta(n) ? ALTURA_DA_PRETA - 5 : ALTURA - 6;
    const [fundo, letra] = ehPreta(n) ? ['#fff', '#111'] : ['#111', '#fff'];
    return `<circle cx="${x(n)}" cy="${y}" r="${dedo ? RAIO_COM_DEDO : RAIO}" stroke="none" fill="${fundo}" class="nota"/>${dedo ? `<text x="${x(n)}" y="${y + LETRA_DO_DEDO * 0.36}" font-size="${LETRA_DO_DEDO}" text-anchor="middle" stroke="none" fill="${letra}" class="dedo">${dedo}</text>` : ''}`;
  };
  const tecla = (n: number) => {
    const [largura, altura] = ehPreta(n) ? [PRETA, ALTURA_DA_PRETA] : [BRANCA, ALTURA];
    return `<rect x="${x(n) - largura / 2}" y="1" width="${largura}" height="${altura}" fill="${ehPreta(n) ? '#111' : '#fff'}" class="${ehPreta(n) ? 'preta' : 'branca'}"/>`;
  };
  const central = brancas.includes(DO_CENTRAL);
  const largura = brancas.length * BRANCA + 2;
  // Na ponta direita o nome não caberia inteiro.
  const paraDentro = brancas.length - brancas.indexOf(DO_CENTRAL) < TECLAS_DO_NOME;
  return `<svg class="teclas" style="width:${largura * 1.5}px" viewBox="0 0 ${largura} ${ALTURA + (central ? 11 : 2)}" stroke="#111" stroke-width="1" aria-hidden="true">${[
    // As pretas por cima das brancas.
    ...brancas.map(tecla), ...teclas.filter(ehPreta).map(tecla), ...teclas.map(bolinha),
    central ? `<text x="${x(DO_CENTRAL) + (paraDentro ? BRANCA / 2 : -BRANCA / 2)}" y="${ALTURA + 9}" font-size="7" text-anchor="${paraDentro ? 'end' : 'start'}" stroke="none" fill="#111">${tr('Dó central')}</text>` : '',
  ].join('')}</svg>`;
}
