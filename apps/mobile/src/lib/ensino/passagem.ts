import { tr } from '@/lib/idioma';
import { Compasso, type ItemRepertorio, pulsosDoCompasso } from '@mgb/contratos';
import { lerAcorde, notasNoTeclado } from '../musicas/acorde';
import { emendaNaProxima } from '../musicas/combinados';
import { lerTom, NOTAS } from '../tom';
import { pontosDoDesvio } from './avaliacao';

/** Contas de passar de uma música para a outra sem parar, sem som nem tela. */

export interface LadoDaPassagem { titulo: string; tom: string | null; bpm: number; compasso: (typeof Compasso.options)[number] }

function lado({ titulo, tom, versao }: ItemRepertorio): LadoDaPassagem | null {
  const compasso = Compasso.safeParse(versao?.compasso ?? '4/4').data;
  // O 7/8 não tem um pulso igual para bater.
  return versao?.bpm && compasso && compasso !== '7/8' ? { titulo, tom: tom ?? versao.tom, bpm: versao.bpm, compasso } : null;
}

/** A música dessa ordem e a que vem depois dela. Nulo se falta a próxima ou o andamento de alguma. */
export function passagemDoCulto(repertorio: ItemRepertorio[], ordem: number): { de: LadoDaPassagem; para: LadoDaPassagem } | null {
  const itens = [...repertorio].sort((a, b) => a.ordem - b.ordem);
  const i = itens.findIndex((x) => x.ordem === ordem);
  const [de, para] = [itens[i], itens[i + 1]].map((x) => (x ? lado(x) : null));
  return i >= 0 && de && para ? { de, para } : null;
}

/** As passagens que o recado manda emendar e que dá para treinar, na ordem do culto. */
export function emendasDoCulto(repertorio: ItemRepertorio[]): { ordem: number; de: string; para: string }[] {
  return [...repertorio].sort((a, b) => a.ordem - b.ordem).flatMap(({ ordem, recado }) => {
    const lados = emendaNaProxima(recado) ? passagemDoCulto(repertorio, ordem) : null;
    return lados ? [{ ordem, de: lados.de.titulo, para: lados.para.titulo }] : [];
  });
}

/** O acorde com sétima que prepara o tom novo. Nulo se o tom não muda ou não é conhecido. */
export function acordeQueLeva(de: string | null, para: string | null): string | null {
  const [a, b] = [lerTom(de ?? ''), lerTom(para ?? '')];
  if (!a || !b || (a.nota === b.nota && a.menor === b.menor)) return null;
  const raiz = (NOTAS as readonly string[]).indexOf(b.nota);
  return raiz < 0 ? null : `${NOTAS[(raiz + 7) % 12]}7`;
}

export interface PulsoDaPassagem {
  lado: 'de' | 'para';
  /** Quando cai, em ms, a partir da primeira batida. */
  em: number;
  forte: boolean;
  /** O clique toca nele. No primeiro compasso da música nova, não: é ali que se vê quem já virou. */
  som: boolean;
}

const COMPASSOS_ANTES = 2, SOZINHO = 1, COMPASSOS_DEPOIS = 3;

export function montarPassagem(de: LadoDaPassagem, para: LadoDaPassagem): PulsoDaPassagem[] {
  let em = 0;
  const compassos = ({ bpm, compasso }: LadoDaPassagem, qual: 'de' | 'para', quantos: number, som: boolean) => {
    const pulsos = pulsosDoCompasso(compasso);
    // Compasso de dois tempos passa depressa: dobra, para dar tempo de firmar.
    return Array.from({ length: quantos * pulsos * (pulsos === 2 ? 2 : 1) }, (_, i): PulsoDaPassagem => {
      const pulso = { lado: qual, em, forte: i % pulsos === 0, som };
      em += 60_000 / bpm;
      return pulso;
    });
  };
  return [...compassos(de, 'de', COMPASSOS_ANTES, true), ...compassos(para, 'para', SOZINHO, false), ...compassos(para, 'para', COMPASSOS_DEPOIS, true)];
}

/** O clique e, no tempo 1, o acorde do tom de cada música. `tudo`: só para ouvir, sem o compasso em silêncio. */
export function somDaPassagem(de: LadoDaPassagem, para: LadoDaPassagem, pulsos: PulsoDaPassagem[], tudo: boolean) {
  const notas = ({ tom }: LadoDaPassagem) => { const a = tom ? lerAcorde(tom) : null; return a ? notasNoTeclado(a) : []; };
  const acordes = { de: notas(de), para: notas(para) };
  const dura = ({ bpm, compasso }: LadoDaPassagem) => (pulsosDoCompasso(compasso) * 60) / bpm;
  const duracao = { de: dura(de), para: dura(para) };
  return pulsos.filter((p) => tudo || p.som).flatMap((p) => [
    { nota: p.forte ? 96 : 89, em: p.em / 1000, dura: 0.12, volume: 0.3 },
    ...(p.forte ? acordes[p.lado].map((nota) => ({ nota, em: p.em / 1000, dura: duracao[p.lado], volume: 0.1 })) : []),
  ]);
}

export interface ResultadoDaPassagem {
  nota: number;
  /** Em que batida da música nova a pessoa firmou, a partir de zero. Nulo se não firmou. */
  firmou: number | null;
  retorno: string;
}

/** Até aqui, em ms, a batida ainda soa junto com a banda. */
const JUNTO = 80;

const mediana = (xs: number[]) => {
  const o = [...xs].sort((a, b) => a - b);
  return o.length ? (o[Math.floor((o.length - 1) / 2)]! + o[Math.floor(o.length / 2)]!) / 2 : 0;
};

/** O toque mais perto de cada pulso, até meio tempo de distância. */
function desviosDe(pulsos: PulsoDaPassagem[], intervalo: number, inicio: number, toques: number[]): (number | null)[] {
  return pulsos.map(({ em }) => {
    const [perto] = toques.map((t) => t - inicio - em).filter((d) => Math.abs(d) < intervalo / 2).sort((a, b) => Math.abs(a) - Math.abs(b));
    return perto ?? null;
  });
}

/** Só a música nova vale nota. O erro que a pessoa já tinha na anterior é do aparelho ou do jeito dela, e sai da conta. */
export function avaliarPassagem(de: LadoDaPassagem, para: LadoDaPassagem, pulsos: PulsoDaPassagem[], inicio: number, toques: number[]): ResultadoDaPassagem {
  const antes = desviosDe(pulsos.filter((p) => p.lado === 'de'), 60_000 / de.bpm, inicio, toques).flatMap((d) => (d === null ? [] : [d]));
  const novos = pulsos.filter((p) => p.lado === 'para');
  const desvios = desviosDe(novos, 60_000 / para.bpm, inicio + mediana(antes), toques);
  const batidos = desvios.filter((d) => d !== null);
  const media = (som: boolean) => {
    const pontos = novos.flatMap((p, i) => (p.som === som ? [desvios[i] === null ? 0 : Math.max(0, pontosDoDesvio(desvios[i]!))] : []));
    return pontos.reduce((s, x) => s + x, 0) / pontos.length;
  };
  // A virada é o treino: o compasso sem clique vale metade, mesmo sendo o mais curto.
  const nota = Math.round((media(false) + media(true)) / 2);

  const ultimoFora = desvios.findLastIndex((d) => d === null || Math.abs(d) > JUNTO);
  const firmou = ultimoFora + 1 < novos.length ? ultimoFora + 1 : null;
  return { nota, firmou, retorno: retornoDaPassagem() };

  function retornoDaPassagem(): string {
    if (batidos.length < novos.length * 0.7) return tr('Na virada, continue batendo, mesmo sem ter certeza. A banda precisa que alguém siga.');
    if (firmou === 0) return tr('Entrou junto desde a primeira batida. A igreja nem percebe a troca.');
    // A primeira batida ainda vem do embalo da música anterior; a tendência aparece nas seguintes.
    const sozinho = desvios.slice(1, novos.findIndex((p) => p.som)).filter((d) => d !== null);
    const tendencia = sozinho.reduce((s, d) => s + d, 0) / Math.max(1, sozinho.length);
    const mudou = Math.sign(para.bpm - de.bpm);
    if (mudou !== 0 && Math.abs(tendencia) > JUNTO / 2) {
      return Math.sign(tendencia) === mudou
        ? tr('Você ficou no andamento da música anterior. Cante a próxima por dentro ainda nos últimos tempos desta.')
        : tr('Você virou, mas passou do ponto: ficou {0} do que a música nova pede.', mudou > 0 ? tr('mais rápido') : tr('mais lento'));
    }
    return tr('A troca balançou um pouco. Marque o primeiro tempo com o corpo e deixe os outros virem dele.');
  }
}

export const fraseDeFirmar = (firmou: number | null): string => (firmou === null ? tr('Ainda não firmou no andamento novo.')
  : firmou === 0 ? tr('Firmou na primeira batida.') : tr('Levou {0} {1} para firmar.', firmou, firmou === 1 ? tr('batida') : tr('batidas')));
