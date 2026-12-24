import { tr } from '@/lib/idioma';
import { nomeNota } from './avaliacao';
import { FIRMAR } from './canto';

/** A voz desenhada: uma linha que anda com o tempo e sobe com a altura. Sem som nem tela. */

/** `midi` tem casa decimal: 57,5 é meio caminho entre o Lá e o Si♭. Nulo é silêncio. */
export interface Ponto { t: number; midi: number | null }
export interface Faixa { de: number; ate: number }

const GUARDA_MS = 20_000;
const LEITURAS = 5;
/** Falha de leitura até aqui não quebra a linha. */
const BURACO_MS = 150;

const mediana = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!;

/** Recebe cada leitura do microfone e devolve a linha até agora, sem os saltos soltos de oitava. */
export function criarLinha(): (t: number, hz: number | null) => Ponto[] {
  let ultimas: (number | null)[] = [];
  let pontos: Ponto[] = [];
  return (t, hz) => {
    ultimas = [...ultimas, hz === null ? null : 69 + 12 * Math.log2(hz / 440)].slice(-LEITURAS);
    const ouvidas = ultimas.filter((m) => m !== null);
    const midi = ouvidas.length * 2 > ultimas.length ? mediana(ouvidas) : null;
    pontos = [...pontos.filter((p) => p.t > t - GUARDA_MS), { t, midi }];
    return pontos;
  };
}

/** Mais que uma oitava: a nota marcada aparece sempre, na oitava de quem canta. */
const SEMITONS = 14;

/** Que notas o quadro mostra. Só anda quando a voz chega na beira, para as linhas não ficarem pulando. */
export function faixaDaLinha(pontos: Ponto[], antes: Faixa | null): Faixa {
  const voz = pontos.findLast((p) => p.midi !== null)?.midi;
  if (voz == null) return antes ?? { de: 53, ate: 53 + SEMITONS };
  if (!antes) return { de: Math.round(voz) - SEMITONS / 2, ate: Math.round(voz) + SEMITONS / 2 };
  if (voz > antes.ate - 1) return { de: Math.ceil(voz) + 1 - SEMITONS, ate: Math.ceil(voz) + 1 };
  if (voz < antes.de + 1) return { de: Math.floor(voz) - 1, ate: Math.floor(voz) - 1 + SEMITONS };
  return antes;
}

export const alturaNoQuadro = (midi: number, { de, ate }: Faixa, altura: number) => ((ate - midi) / (ate - de)) * altura;

/** Um traço para cada trecho cantado. O som mais novo fica na direita. */
export function tracosDaLinha(pontos: Ponto[], faixa: Faixa, { largura, altura, mostraMs }: { largura: number; altura: number; mostraMs: number }) {
  const fim = pontos.at(-1)?.t ?? 0;
  const tracos: { x: number; y: number }[][] = [];
  let ultimo = -Infinity;
  for (const { t, midi } of pontos) {
    if (midi === null || t < fim - mostraMs) continue;
    if (t - ultimo > BURACO_MS || !tracos.length) tracos.push([]);
    tracos.at(-1)!.push({ x: largura * (1 - (fim - t) / mostraMs), y: alturaNoQuadro(midi, faixa, altura) });
    ultimo = t;
  }
  return tracos;
}

export type Jeito = 'firme' | 'caiu' | 'subiu' | 'baixa' | 'alta' | 'outra';
export interface NotaSegurada { nota: number; segundos: number; jeito: Jeito }

const LONGA_MS = 1500;
/** Quanto a voz pode passear, de ponta a ponta, e ainda ser uma nota só. Cabe o vibrato. */
const PASSEIO = 1.2;
/** Diferença entre o começo e o fim que já se ouve, em semitons. */
const ESCORREGOU = 0.35;
const FORA_DO_LUGAR = 0.25;
/** Com nota marcada, daqui em diante é outra nota, e não a marcada desafinada. */
const OUTRA_NOTA = 0.75;

/** O último trecho longo numa nota só. */
function trechoLongo(pontos: Ponto[]): { t: number; midi: number }[] | null {
  const voz = pontos.flatMap(({ t, midi }) => (midi === null ? [] : [{ t, midi }]));
  let achado: typeof voz | null = null;
  let de = 0;
  voz.forEach((p, i) => {
    if (i && p.t - voz[i - 1]!.t > BURACO_MS) de = i;
    let trecho = voz.slice(de, i + 1);
    const passeio = () => Math.max(...trecho.map((x) => x.midi)) - Math.min(...trecho.map((x) => x.midi));
    while (passeio() > PASSEIO) trecho = voz.slice(++de, i + 1);
    const dura = p.t - trecho[0]!.t;
    if (dura < LONGA_MS) return;
    // O mesmo trecho com a ponta caindo não toma o lugar da nota inteira.
    if (!achado || trecho[0]!.t > achado.at(-1)!.t || dura >= achado.at(-1)!.t - achado[0]!.t) achado = trecho;
  });
  return achado;
}

/** Como foi a última nota longa. `alvo` vale em qualquer oitava: cada um canta na sua. */
export function notaSegurada(pontos: Ponto[], alvo?: number): NotaSegurada | null {
  const trecho = trechoLongo(pontos);
  if (!trecho) return null;
  const inicio = trecho[0]!.t;
  const corpo = trecho.filter((p) => p.t >= inicio + FIRMAR * 1000).map((p) => p.midi);
  const meio = mediana(corpo);
  const terco = Math.floor(corpo.length / 3);
  const escorregou = mediana(corpo.slice(-terco)) - mediana(corpo.slice(0, terco));
  const desvio = alvo === undefined ? meio - Math.round(meio) : ((((meio - alvo + 6) % 12) + 12) % 12) - 6;
  const outra = Math.abs(desvio) >= OUTRA_NOTA;
  const jeito: Jeito = outra ? 'outra'
    : escorregou <= -ESCORREGOU ? 'caiu' : escorregou >= ESCORREGOU ? 'subiu'
      : desvio < -FORA_DO_LUGAR ? 'baixa' : desvio > FORA_DO_LUGAR ? 'alta' : 'firme';
  return { nota: Math.round(outra ? meio : meio - desvio), segundos: (trecho.at(-1)!.t - inicio) / 1000, jeito };
}

const RETORNO: Record<Exclude<Jeito, 'outra'>, string> = {
  firme: tr('firme e no lugar.'),
  caiu: tr('mas foi caindo. Guarde ar para o fim e solte sempre com a mesma força.'),
  subiu: tr('mas foi subindo. Relaxe o queixo e não aumente a força no fim.'),
  baixa: tr('um pouco abaixo dela. Ouça a nota de novo e pense nela mais alta.'),
  alta: tr('um pouco acima dela. Ouça a nota de novo e cante com menos força.'),
};

export function fraseDaNota({ nota, segundos, jeito }: NotaSegurada, alvo?: number): string {
  const tempo = `${Math.round(segundos * 10) / 10}`.replace('.', ',');
  const comeco = tr('Você segurou o {0} por {1} segundos', nomeNota(nota), tempo);
  return jeito === 'outra' ? tr('{0}, mas a nota marcada é o {1}. Ouça de novo e procure devagar.', comeco, nomeNota(alvo ?? nota)) : `${comeco}, ${RETORNO[jeito]}`;
}
