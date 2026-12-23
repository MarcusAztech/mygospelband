import type { NotaDoSolo, Solo } from '@mgb/contratos';
import { notaDaCorda } from '../ensino/avaliacao';
import { lerAcorde } from '../musicas/acorde';
import { casaDeOrigem, desvioDaCorda } from './altura-da-corda';

/*
 * O som do solo, calculado do zero: nenhuma gravação. Cada corda é uma onda que vai e volta (guia de onda digital):
 * o tamanho da volta é a altura, e a cada volta ela perde um pouco dos agudos, como a corda de verdade.
 * Ligado, deslize, bend e vibrato mudam o tamanho da volta com a corda soando. Por isso tocar mais devagar não muda o tom.
 */

const TAM = 4096;
const MASCARA = TAM - 1;
/** De quantas em quantas amostras a altura é refeita. */
const PASSO = 16;
/** Daqui para cima a perda por volta diminui. */
const AGUDA_HZ = 330;
const PALHETA_EM = 0.13;
const CAPTADOR_EM = 0.19;

/** Sorteio com semente: o mesmo solo dá sempre o mesmo som. */
function ruido(semente: number) {
  let x = semente | 0 || 1;
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 2147483648 - 1; };
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

interface Ataque { forca: number; brilho: number; harmonico?: boolean }

/** O empurrão da palheta: um ciclo de ruído, com o buraco de quem palheta perto da ponte. */
function empurrao(periodo: number, { forca, brilho, harmonico }: Ataque, sortear: () => number): Float32Array {
  const n = Math.max(8, Math.round(periodo));
  const cru = new Float32Array(n);
  let baixo = 0;
  for (let i = 0; i < n; i++) { baixo += brilho * (sortear() - baixo); cru[i] = baixo; }
  const volta = Math.max(1, Math.round(n * PALHETA_EM));
  let saida = cru.map((v, i) => v - cru[(i - volta + n) % n]!);
  if (harmonico) {
    // O dedo encostado a um quarto da corda só deixa soar o que se repete quatro vezes nela.
    const q = n / 4;
    saida = saida.map((_, i) => (saida[i]! + saida[Math.round(i + q) % n]! + saida[Math.round(i + 2 * q) % n]! + saida[Math.round(i + 3 * q) % n]!) / 2);
  }
  let energia = 0;
  for (const v of saida) energia += v * v;
  const ajuste = forca / Math.sqrt(energia / n || 1);
  return saida.map((v) => v * ajuste);
}

interface Trecho {
  inicio: number; fim: number;
  /** Segundos até a mão abafar a corda. */
  soaAte: number;
  altura: (s: number) => number;
  /** Tempo, em segundos, para o som cair mil vezes. */
  sustenta: number;
  /** De 0 a 1: quanto dos agudos se perde a cada volta, nas notas graves e médias. */
  perda: number;
  ataque: Ataque;
}

/** Faz soar uma corda. Os trechos vêm em ordem, e um começa com a corda ainda vibrando do outro. */
function soarCorda(saida: Float32Array, taxa: number, trechos: Trecho[], sortear: () => number, volume = 1) {
  const linha = new Float32Array(TAM);
  let n = 0;
  let anterior = 0;
  for (const t of trechos) {
    const fim = Math.min(saida.length, Math.round(t.fim * taxa));
    const comeco = Math.round(t.inicio * taxa);
    const golpe = empurrao(taxa / hz(t.altura(1)), t.ataque, sortear);
    const abafa = Math.round(t.soaAte * taxa);
    let atraso = 0, ganho = 0, perto = 0, perda = 0;
    for (let i = comeco; i < fim; i++, n++) {
      const desde = i - comeco;
      if (desde % PASSO === 0) {
        const f = hz(t.altura(desde / taxa));
        // A corda aguda dá muito mais voltas por segundo: com a mesma perda em cada uma, a nota morreria na hora.
        perda = t.perda * Math.min(1, AGUDA_HZ / f) ** 1.5;
        // O filtro de perda e a leitura entre amostras também atrasam: sai da conta para a nota ficar afinada.
        atraso = taxa / f - perda;
        ganho = 10 ** (-3 / (f * (desde > abafa ? 0.12 : t.sustenta)));
        perto = Math.round((taxa / f) * CAPTADOR_EM);
      }
      const inteiro = Math.floor(atraso);
      const x = atraso - inteiro;
      const a = linha[(n - inteiro + 1) & MASCARA]!, b = linha[(n - inteiro) & MASCARA]!, c = linha[(n - inteiro - 1) & MASCARA]!, d = linha[(n - inteiro - 2) & MASCARA]!;
      // Interpolação cúbica: a linear apagaria os agudos e desafinaria o bend.
      const lido = -a * x * (x - 1) * (x - 2) / 6 + b * (x + 1) * (x - 1) * (x - 2) / 2 - c * (x + 1) * x * (x - 2) / 2 + d * (x + 1) * x * (x - 1) / 6;
      const y = ganho * (lido * (1 - perda) + anterior * perda) + (desde < golpe.length ? golpe[desde]! : 0);
      anterior = lido;
      linha[n & MASCARA] = y;
      saida[i]! += volume * (y - 0.6 * linha[(n - perto) & MASCARA]!);
    }
  }
}

const ATAQUES: Record<NotaDoSolo['tecnica'], Ataque> = {
  palheta: { forca: 1, brilho: 0.55 },
  ligado: { forca: 0.28, brilho: 0.35 },
  deslize: { forca: 0.12, brilho: 0.3 },
  tapping: { forca: 0.55, brilho: 0.5 },
  harmonico: { forca: 1.1, brilho: 0.8, harmonico: true },
};
/** Sem corda soando antes não há o que ligar: a nota precisa de ataque próprio. */
const FORCA_SEM_ORIGEM = 0.7;
/** Quanto a última nota de uma corda ainda soa depois que a mão sai dela. */
const SOBRA_S = 0.12;
const CAUDA_S = 1.5;

export const duracaoDoSolo = (solo: Solo, segundosPorPulso: number) => solo.partes.at(-1)!.ate * segundosPorPulso;

/** A guitarra solo, sem efeito nenhum: o que sairia do captador. */
export function sintetizarSolo(solo: Pick<Solo, 'notas' | 'afinacao' | 'partes'>, segundosPorPulso: number, taxa: number): Float32Array {
  const saida = new Float32Array(Math.ceil((solo.partes.at(-1)!.ate * segundosPorPulso + CAUDA_S) * taxa));
  const sortear = ruido(20261223);
  for (let corda = 1; corda <= 6; corda++) {
    const minhas = solo.notas.flatMap((nota, i) => (nota.corda === corda ? [{ nota, i }] : []));
    const trechos = minhas.map(({ nota, i }, k): Trecho => {
      const inicio = nota.em * segundosPorPulso;
      const segundos = nota.dura * segundosPorPulso;
      const seguinte = minhas[k + 1];
      const veioDe = casaDeOrigem(solo.notas, i);
      const base = notaDaCorda(solo.afinacao, corda, nota.casa);
      const ultima = i === solo.notas.length - 1;
      const ataque = ATAQUES[nota.tecnica];
      return {
        inicio, fim: Math.min(inicio + segundos + (ultima ? CAUDA_S : SOBRA_S), seguinte ? seguinte.nota.em * segundosPorPulso : Infinity),
        soaAte: ultima ? Infinity : segundos,
        altura: (s) => base + desvioDaCorda(nota, s, segundos, veioDe),
        sustenta: 7, perda: 0.22,
        ataque: veioDe === null && ataque.forca < FORCA_SEM_ORIGEM ? { ...ataque, forca: FORCA_SEM_ORIGEM } : ataque,
      };
    });
    soarCorda(saida, taxa, trechos, sortear);
  }
  return normalizar(saida, 0.8);
}

/** Uma nota só, para quando a pessoa toca na guitarra da tela. */
export function sintetizarNota(midi: number, taxa: number, segundos = 1.8): Float32Array {
  const saida = new Float32Array(Math.ceil(segundos * taxa));
  soarCorda(saida, taxa, [{ inicio: 0, fim: segundos, soaAte: segundos - 0.25, altura: () => midi, sustenta: 6, perda: 0.22, ataque: ATAQUES.palheta }], ruido(midi));
  return normalizar(saida, 0.7);
}

function normalizar(som: Float32Array, pico: number) {
  let maior = 0;
  for (const v of som) maior = Math.max(maior, Math.abs(v));
  if (maior > 0) for (let i = 0; i < som.length; i++) som[i]! *= pico / maior;
  return som;
}

// ---------- A base ----------

export interface SomDaBase { em: number; dura: number; midi?: number; peca?: 'bumbo' | 'caixa' | 'chimbal'; abafado?: boolean }

const naRegiao = (classe: number, de: number) => de + ((classe - de) % 12 + 12) % 12;

/** O que a base toca, em pulsos: dedilhado de violão ou guitarra abafada com bateria. */
export function montarBase(solo: Pick<Solo, 'acordes' | 'base' | 'compasso'>): SomDaBase[] {
  return solo.acordes.flatMap(({ nome, em, dura }) => {
    const lido = lerAcorde(nome);
    if (!lido) return [];
    const grave = naRegiao(lido.baixo, 40);
    if (solo.base === 'rock') {
      const sons: SomDaBase[] = [];
      for (let p = 0; p < dura; p += 0.5) {
        const aberto = p === 0 || p === dura - 0.5;
        for (const midi of [grave, grave + 7, grave + 12]) sons.push({ em: em + p, dura: aberto ? 0.9 : 0.4, midi, abafado: !aberto });
        sons.push({ em: em + p, dura: 0.1, peca: 'chimbal' });
        if (p % 2 === 0) sons.push({ em: em + p, dura: 0.3, peca: 'bumbo' });
        if (p % 2 === 1) sons.push({ em: em + p, dura: 0.3, peca: 'caixa' });
      }
      return sons;
    }
    const notas = lido.intervalos.map((i) => naRegiao(lido.raiz + i, 52)).sort((a, b) => a - b).slice(0, 4);
    const subida = [...notas, ...notas.slice(1, -1).reverse()];
    const passo = solo.compasso === '6/8' ? 1 : 0.5;
    const quantos = Math.round(dura / passo);
    return Array.from({ length: quantos }, (_, k): SomDaBase => (k === 0
      ? { em, dura, midi: grave }
      : { em: em + k * passo, dura: Math.min(dura - k * passo, 3 * passo) + passo / 2, midi: subida[(k - 1) % subida.length]! }));
  });
}

function baterPeca(saida: Float32Array, taxa: number, em: number, peca: NonNullable<SomDaBase['peca']>, sortear: () => number) {
  const { dura, volume } = { bumbo: { dura: 0.22, volume: 1.1 }, caixa: { dura: 0.16, volume: 0.45 }, chimbal: { dura: 0.05, volume: 0.13 } }[peca];
  const de = Math.round(em * taxa), n = Math.round(dura * taxa);
  let fase = 0, antes = 0;
  for (let i = 0; i < n && de + i < saida.length; i++) {
    const cai = Math.exp((-6 * i) / n);
    const s = sortear();
    fase += (2 * Math.PI * (peca === 'bumbo' ? 48 + 90 * Math.exp(-i / (0.02 * taxa)) : 190)) / taxa;
    const som = peca === 'bumbo' ? Math.sin(fase) : peca === 'caixa' ? s * 0.8 + Math.sin(fase) * 0.4 : s - antes;
    antes = s;
    saida[de + i]! += volume * cai * som;
  }
}

export function sintetizarBase(solo: Solo, segundosPorPulso: number, taxa: number): Float32Array {
  const saida = new Float32Array(Math.ceil((duracaoDoSolo(solo, segundosPorPulso) + CAUDA_S) * taxa));
  const sortear = ruido(1818);
  const rock = solo.base === 'rock';
  for (const { em, dura, midi, peca, abafado } of montarBase(solo)) {
    const inicio = em * segundosPorPulso;
    if (peca) { baterPeca(saida, taxa, inicio, peca, sortear); continue; }
    const segundos = dura * segundosPorPulso;
    soarCorda(saida, taxa, [{
      inicio, fim: inicio + segundos + 0.15, soaAte: segundos, altura: () => midi!,
      sustenta: abafado ? 0.35 : 3, perda: abafado ? 0.5 : 0.35, ataque: { forca: abafado ? 0.5 : 0.7, brilho: rock ? 0.3 : 0.25 },
    }], sortear, midi! < 50 ? 1 : 0.7);
  }
  return normalizar(saida, 0.8);
}
