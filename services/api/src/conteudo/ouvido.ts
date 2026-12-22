import type { PerguntaOuvido, RodadaOuvido } from '@mgb/contratos';
import { daCifra, GRAUS, lerTom, noTeclado, simplificar, type Acorde, type PartesDaCifra } from './treino.js';

/** Treino de ouvido com os acordes das músicas da igreja. Sem banco: a mesma semente dá sempre a mesma rodada. */

type Tom = NonNullable<ReturnType<typeof lerTom>>;

export interface FonteOuvido {
  musica: string | null;
  tom: string;
  /** Acordes que estão mesmo na cifra; sem ela, nenhum. */
  daCifra: Acorde[];
  tonica: Acorde;
  acordes: Acorde[];
  /** Trechos de quatro acordes seguidos. */
  sequencias: Acorde[][];
  escala: Tom;
}

const TAMANHO = 4;
const TONS_COMUNS = ['G', 'C', 'D', 'A', 'E', 'Em', 'Am'];
/** Caminhos comuns, na ordem de GRAUS. */
const CAMINHOS = [[0, 1, 2, 3], [0, 2, 3, 1], [2, 3, 0, 1], [0, 3, 0, 1]];
const chave = (a: Acorde) => `${a.raiz}${a.menor ? 'm' : ''}`;
const mesmo = (a: Acorde, b: Acorde) => chave(a) === chave(b);
const semRepetir = (lista: Acorde[]) => lista.filter((a, i) => lista.findIndex((b) => mesmo(a, b)) === i);

/** Trechos de quatro acordes que a música toca em seguida, dentro de uma mesma parte, com pelo menos três diferentes. */
function trechos(cifra: PartesDaCifra): Acorde[][] {
  return cifra.flatMap(({ acordes }) => {
    const simples = acordes.map((a) => simplificar(a, 'teclado'));
    // Acorde sem forma simples (sus, dim) corta o trecho: tocar outro no lugar seria ensinar errado.
    const seguidos = simples.filter((a, i) => !a || !simples[i - 1] || !mesmo(a, simples[i - 1]!));
    return seguidos.flatMap((_, i) => {
      const trecho = seguidos.slice(i, i + TAMANHO).filter((a) => a !== null);
      return trecho.length === TAMANHO && semRepetir(trecho).length > 2 ? [trecho] : [];
    });
  });
}

function montarFonte(musica: string | null, tom: string, cifra: PartesDaCifra | null): FonteOuvido | null {
  const escala = lerTom(tom);
  if (!escala) return null;
  const doTom = GRAUS[escala.menor ? 'menor' : 'maior'].map(([semitons, m]) => {
    const raiz = (escala.tonica + semitons) % 12;
    return { nome: escala.nomes[raiz]! + m, raiz, menor: m === 'm' };
  });
  const daMusica = cifra ? daCifra(cifra.flatMap((p) => p.acordes), 'teclado') : [];
  const temCifra = daMusica.length > 1;
  const sequencias = temCifra ? trechos(cifra!) : [];
  return {
    musica, tom, escala, tonica: doTom[0]!,
    daCifra: temCifra ? daMusica : [],
    acordes: daMusica.length >= TAMANHO ? semRepetir(daMusica) : semRepetir([...daMusica, ...doTom]),
    sequencias: sequencias.length ? sequencias : CAMINHOS.map((c) => c.map((i) => doTom[i]!)),
  };
}

/** Nulo se o tom falta ou não dá para entender. */
export const fonteDaMusica = (musica: string, tom: string | null, cifra: PartesDaCifra | null) => (tom ? montarFonte(musica, tom, cifra) : null);

/** Sorteio repetível (mulberry32). */
function sorteio(semente: number) {
  let s = semente >>> 0;
  const proximo = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return <T>(lista: readonly T[]): T[] => {
    const copia = [...lista];
    for (let i = copia.length - 1; i > 0; i--) {
      const j = Math.floor(proximo() * (i + 1));
      [copia[i], copia[j]] = [copia[j]!, copia[i]!];
    }
    return copia;
  };
}
type Embaralhar = ReturnType<typeof sorteio>;

/** O acorde fechado com a fundamental embaixo, para o ouvido achar a raiz. */
const tocar = (a: Acorde) => [43 + (((a.raiz - 43) % 12) + 12) % 12, ...noTeclado(a).notas];
const ESCALA = { maior: [0, 2, 4, 5, 7, 9, 11], menor: [0, 2, 3, 5, 7, 8, 10] };

/** Só diz que é da música o que está na cifra dela. */
function situar({ musica, tom, daCifra: proprios }: FonteOuvido, certos: Acorde[]): string {
  if (!musica) return `No tom de ${tom}.`;
  return certos.every((c) => proprios.some((a) => mesmo(a, c))) ? `No tom de ${tom}, com os acordes de "${musica}".` : `No tom de ${tom}, o mesmo de "${musica}".`;
}

function explicar(a: Acorde, { escala, tom }: FonteOuvido): string {
  const grau = ESCALA[escala.menor ? 'menor' : 'maior'].indexOf((a.raiz - escala.tonica + 12) % 12) + 1;
  if (grau === 1 && a.menor === escala.menor) return `Era ${a.nome}, a casa: o acorde que dá nome ao tom.`;
  return grau ? `Era ${a.nome}, o ${grau}º grau de ${tom}.` : `Era ${a.nome}, um acorde de fora do tom de ${tom}.`;
}

function perguntaDeModo(fonte: FonteOuvido, certo: Acorde): Omit<PerguntaOuvido, 'id'> {
  return {
    tipo: 'modo', pergunta: 'Este acorde é maior ou menor?', contexto: situar(fonte, [certo]), tonica: null,
    opcoes: [{ rotulo: 'Maior', acordes: [tocar({ ...certo, menor: false })] }, { rotulo: 'Menor', acordes: [tocar({ ...certo, menor: true })] }],
    certa: certo.menor ? 1 : 0, explicacao: explicar(certo, fonte),
  };
}

function perguntaDeAcorde(fonte: FonteOuvido, certo: Acorde, embaralhar: Embaralhar): Omit<PerguntaOuvido, 'id'> {
  const opcoes = embaralhar([certo, ...embaralhar(fonte.acordes.filter((a) => !mesmo(a, certo))).slice(0, 3)]);
  return {
    tipo: 'acorde', pergunta: `Primeiro toca ${fonte.tonica.nome}, a casa. Qual acorde vem depois?`, contexto: situar(fonte, [certo]), tonica: tocar(fonte.tonica),
    opcoes: opcoes.map((a) => ({ rotulo: a.nome, acordes: [tocar(a)] })), certa: opcoes.indexOf(certo), explicacao: explicar(certo, fonte),
  };
}

const escrever = (s: Acorde[]) => s.map((a) => a.nome).join(' → ');
const igual = (a: Acorde[], b: Acorde[]) => a.every((x, i) => mesmo(x, b[i]!));

/** As erradas trocam um acorde só, nunca o primeiro, e não podem ser outro trecho da mesma música. */
function perguntaDeSequencia(fonte: FonteOuvido, certa: Acorde[], embaralhar: Embaralhar): Omit<PerguntaOuvido, 'id'> {
  const trocadas = certa.flatMap((atual, i) => (i === 0 ? [] : fonte.acordes
    .filter((a) => !mesmo(a, atual) && !mesmo(a, certa[i - 1]!) && !(certa[i + 1] && mesmo(a, certa[i + 1]!)))
    .map((a) => certa.map((c, j) => (j === i ? a : c)))));
  const servem = trocadas.filter((t) => !fonte.sequencias.some((s) => igual(s, t)));
  const opcoes = embaralhar([certa, ...embaralhar(servem.length ? servem : trocadas).slice(0, 2)]);
  return {
    tipo: 'sequencia', pergunta: 'Qual destes caminhos tocou?', contexto: situar(fonte, certa), tonica: null,
    opcoes: opcoes.map((s) => ({ rotulo: escrever(s), acordes: s.map(tocar) })), certa: opcoes.indexOf(certa), explicacao: `Era ${escrever(certa)}.`,
  };
}

/** Três de maior ou menor, três de acorde e duas de caminho, revezando as músicas. */
export function montarRodada(musicas: FonteOuvido[], semente: number): RodadaOuvido {
  const embaralhar = sorteio(semente);
  const fontes = embaralhar(musicas.length ? musicas : TONS_COMUNS.map((t) => montarFonte(null, t, null)!));
  const usados = new Set<string>();
  let vez = 0;
  /** O primeiro que ainda não saiu nesta rodada; se todos saíram, repete. */
  const escolher = <T>(tipo: string, lista: T[], nome: (item: T) => string): T => {
    const mexida = embaralhar(lista);
    const item = mexida.find((x) => !usados.has(`${tipo}:${nome(x)}`)) ?? mexida[0]!;
    usados.add(`${tipo}:${nome(item)}`);
    return item;
  };
  const daVez = () => fontes[vez++ % fontes.length]!;

  const modos = embaralhar([true, false, embaralhar([true, false])[0]!]).map((menor) => {
    const fonte = daVez();
    const servem = [...fonte.acordes, ...montarFonte(null, fonte.tom, null)!.acordes].filter((a) => a.menor === menor);
    return perguntaDeModo(fonte, escolher('modo', servem, chave));
  });
  const acordes = [1, 2, 3].map(() => { const fonte = daVez(); return perguntaDeAcorde(fonte, escolher('acorde', fonte.acordes, chave), embaralhar); });
  const sequencias = [1, 2].map(() => { const fonte = daVez(); return perguntaDeSequencia(fonte, escolher('sequencia', fonte.sequencias, escrever), embaralhar); });
  const perguntas = [...modos, ...acordes, ...sequencias].map((p, i) => ({ id: String(i + 1), ...p }));
  return { musicas: fontes.slice(0, perguntas.length).flatMap((f) => (f.musica ? [f.musica] : [])), perguntas };
}
