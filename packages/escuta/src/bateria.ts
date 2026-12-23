import { HERTZ } from './cqt.js';
import { hann, quadros } from './fft.js';

export type PecaDaBateria = 'bumbo' | 'caixa' | 'chimbal' | 'prato';
/** `forca` de 0 a 1, comparada com a pancada mais forte da mesma peça. */
export interface Toque { em: number; peca: PecaDaBateria; forca: number }

const N = 1024;
const SALTO = 128;
const POR_SEGUNDO = HERTZ / SALTO;
const FAIXAS = 24;
/** Fronteiras das faixas, em raias do espectro: alargam com a frequência, como o ouvido. */
const BORDAS = (() => {
  const b = Array.from({ length: FAIXAS + 1 }, (_, i) => Math.round(((43 * (10_800 / 43) ** (i / FAIXAS)) * N) / HERTZ));
  for (let i = 1; i <= FAIXAS; i += 1) b[i] = Math.max(b[i]!, b[i - 1]! + 1);
  return b;
})();
const centro = (f: number) => (((BORDAS[f]! + BORDAS[f + 1]!) / 2) * HERTZ) / N;

/** As faixas que contam cada história, em hertz. */
const regiao = (de: number, ate: number) => Array.from({ length: FAIXAS }, (_, f) => f).filter((f) => centro(f) >= de && centro(f) < ate);
const GRAVE = regiao(45, 125);
const CORPO = regiao(155, 330);
const ESTEIRA = regiao(2200, 5000);
const BRILHO = regiao(7000, 11_000);

/** A força de cada faixa a cada instante. */
function espectro(som: Float32Array): { linhas: number; dados: Float32Array } {
  const linhas = 1 + Math.floor(som.length / SALTO);
  const dados = new Float32Array(linhas * FAIXAS);
  quadros(som, N, SALTO, hann(N), (q, re, im) => {
    for (let f = 0; f < FAIXAS; f += 1) {
      let v = 0;
      for (let k = BORDAS[f]!; k < BORDAS[f + 1]!; k += 1) v += re[k]! ** 2 + im[k]! ** 2;
      dados[q * FAIXAS + f] = Math.sqrt(v);
    }
  });
  return { linhas, dados };
}

const noLugar = (v: number[], quanto: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * quanto))] ?? 0;

/** Os instantes em que alguma coisa bateu. */
function ataquesDaBateria({ linhas, dados }: ReturnType<typeof espectro>): number[] {
  const teto = Array.from({ length: FAIXAS }, (_, f) => { let m = 0; for (let q = 0; q < linhas; q += 1) m = Math.max(m, dados[q * FAIXAS + f]!); return m || 1; });
  const sobe = new Float32Array(linhas);
  for (let q = 2; q < linhas; q += 1) {
    for (let f = 0; f < FAIXAS; f += 1) {
      const chao = teto[f]! * 0.03;
      sobe[q]! += Math.max(0, Math.log((dados[q * FAIXAS + f]! + chao) / (dados[(q - 2) * FAIXAS + f]! + chao))) / FAIXAS;
    }
  }
  const achados: number[] = [];
  const perto = Math.round(0.03 * POR_SEGUNDO);
  const volta = Math.round(0.12 * POR_SEGUNDO);
  for (let q = 1; q < linhas; q += 1) {
    let maior = true;
    let media = 0;
    for (let k = Math.max(0, q - volta); k <= Math.min(linhas - 1, q + volta); k += 1) {
      if (Math.abs(k - q) <= perto && (sobe[k]! > sobe[q]! || (sobe[k] === sobe[q] && k < q))) { maior = false; break; }
      media += sobe[k]! / (2 * volta + 1);
    }
    if (maior && sobe[q]! > 0.08 + media) achados.push(q);
  }
  return achados;
}

const media = (v: ArrayLike<number>, faixas: number[]) => faixas.reduce((s, f) => s + v[f]!, 0) / faixas.length;
const POUCOS = 3;

/**
 * O som de cada peça nesta gravação: o ataque típico entre os que parecem ser só dela. Cada bateria soa de um jeito, então
 * molde pronto erra. Nulo quando a peça quase não aparece.
 */
function moldes(subiu: Float64Array[]): (Float64Array | null)[] {
  const vistos = subiu.map((x) => ({ x, grave: media(x, GRAVE), corpo: media(x, CORPO), esteira: media(x, ESTEIRA), brilho: media(x, BRILHO) }));
  const forte = (k: 'grave' | 'esteira' | 'brilho', de = vistos) => noLugar(de.map((v) => v[k]), 0.9);
  const tipico = (de: typeof vistos) => (de.length < POUCOS ? null : Float64Array.from({ length: FAIXAS }, (_, f) => noLugar(de.map((v) => v.x[f]!), 0.5)));
  const topoGrave = forte('grave');
  const bumbos = vistos.filter((v) => v.grave > 0.4 * topoGrave && v.grave > 1.3 * v.corpo);
  // O chimbal bate junto com o bumbo quase sempre: o molde sai dos que têm menos brilho.
  const bumbo = tipico([...bumbos].sort((a, b) => a.brilho / a.grave - b.brilho / b.grave).slice(0, Math.max(POUCOS, Math.ceil(bumbos.length / 3))));
  const resto = vistos.filter((v) => !bumbos.includes(v) && v.brilho > 0.02 * forte('brilho'));
  const comCorpo = resto.filter((v) => v.corpo > 0.15 * v.esteira);
  const caixa = tipico(comCorpo.filter((v) => v.esteira > 0.4 * forte('esteira', comCorpo) && v.brilho < 2.5 * v.esteira));
  // Na levada em que todo tempo tem bumbo, a caixa nunca vem sozinha.
  const junto = bumbo && caixa ? media(caixa, GRAVE) / media(bumbo, GRAVE) : 0;
  if (junto > 0.5) caixa!.forEach((y, f) => { caixa![f] = Math.max(0, y - junto * bumbo![f]!); });
  const agudos = resto.filter((v) => v.corpo <= 0.15 * v.esteira || (v.brilho > 2.5 * v.esteira && v.corpo < 0.5 * v.brilho));
  return [bumbo, caixa, tipico(agudos.filter((v) => v.brilho > 0.3 * forte('brilho', agudos)))];
}

/** Quanto de cada molde soma o que subiu num ataque: 1 é uma pancada típica. */
function quantoDeCada(x: Float64Array, pecas: (Float64Array | null)[], peso: Float64Array): number[] {
  const h = pecas.map((m) => (m ? 0.5 : 0));
  for (let volta = 0; volta < 60; volta += 1) {
    const soma = Float64Array.from({ length: FAIXAS }, (_, f) => 1e-9 + pecas.reduce((s, m, p) => s + (m ? m[f]! * h[p]! : 0), 0));
    pecas.forEach((m, p) => {
      if (!m) return;
      let [cima, baixo] = [0, 1e-9];
      for (let f = 0; f < FAIXAS; f += 1) { cima += (peso[f]! * m[f]! * x[f]!) / soma[f]!; baixo += peso[f]! * m[f]!; }
      h[p]! *= cima / baixo;
    });
  }
  return h;
}

/** `som` da bateria sozinha, em mono, 22.050 Hz. Tambor (tom) sai como bumbo ou caixa, e condução sai como chimbal. */
export function acharBateria(som: Float32Array): Toque[] {
  let maior = 0;
  for (const x of som) maior = Math.max(maior, Math.abs(x));
  if (som.length < N || maior < 0.003) return [];
  const e = espectro(som);
  const ataques = ataquesDaBateria(e);
  if (ataques.length === 0) return [];
  const forte = (q: number, f: number) => e.dados[Math.min(e.linhas - 1, Math.max(0, q)) * FAIXAS + f]!;
  const subiu = ataques.map((q) => Float64Array.from({ length: FAIXAS }, (_, f) => Math.max(0, Math.max(forte(q, f), forte(q + 2, f), forte(q + 4, f)) - Math.min(forte(q - 4, f), forte(q - 6, f)))));
  const pecas = moldes(subiu);
  const peso = Float64Array.from({ length: FAIXAS }, (_, f) => 1 / (1e-9 + Math.max(...pecas.map((m) => m?.[f] ?? 0))));
  const quantos = subiu.map((x) => quantoDeCada(x, pecas, peso));
  const tem = (p: number) => quantos.map((h) => h[p]! >= LIMITE[p]!);
  const caixa = tem(1);
  // A caixa também tem grave: junto dela, o bumbo precisa aparecer mais.
  const bumbo = quantos.map((h) => h[0]! >= LIMITE[0]! + 0.25 * h[1]!);
  const chimbal = comOChimbalEscondido(ataques.map(horaDe), tem(2), bumbo, caixa, !!pecas[0] && !!pecas[2] && media(pecas[0], BRILHO) > 0.6 * media(pecas[2], BRILHO));
  const pratos = pratosDeAtaque(e, ataques, chimbal);
  const forca = (h: number[], p: number) => Math.min(1, Math.max(LIMITE[p]!, h[p]!) / 1.5);
  return ataques.flatMap((q, i): Toque[] => {
    const h = quantos[i]!;
    const em = horaDe(q);
    return [
      ...(bumbo[i] ? [{ em, peca: 'bumbo' as const, forca: forca(h, 0) }] : []),
      ...(caixa[i] ? [{ em, peca: 'caixa' as const, forca: forca(h, 1) }] : []),
      ...(pratos[i] ? [{ em, peca: 'prato' as const, forca: 1 }] : chimbal[i] ? [{ em, peca: 'chimbal' as const, forca: forca(h, 2) }] : []),
    ];
  });
}
const LIMITE = [0.4, 0.4, 0.35];
const horaDe = (q: number) => (q + 1) / POR_SEGUNDO;

/**
 * O chiado da caixa cobre o chimbal que bate junto, e às vezes o estalo do bumbo também. Se ele vinha batendo e continua
 * depois, com a mesma distância dos dois lados, bateu ali também.
 */
function comOChimbalEscondido(horas: number[], chimbal: boolean[], bumbo: boolean[], caixa: boolean[], bumboCobre: boolean): boolean[] {
  const batem = horas.filter((_, i) => chimbal[i]);
  const noMeio = horas.map((em) => {
    const antes = batem.filter((t) => t < em - 0.06).at(-1);
    const depois = batem.find((t) => t > em + 0.06);
    return antes !== undefined && depois !== undefined && depois - antes < 1.2 && Math.abs(antes + depois - 2 * em) < 0.05;
  });
  const cercados = horas.map((_, i) => i).filter((i) => noMeio[i] && bumbo[i] && !caixa[i]);
  // Quando o bumbo deixa ouvir o chimbal, ele conta se a mão bate nos tempos ou só entre eles.
  const nosTempos = bumboCobre || cercados.length < POUCOS || cercados.filter((i) => chimbal[i]).length >= cercados.length / 2;
  const coberto = horas.map((_, i) => nosTempos && (caixa[i]! || (bumbo[i]! && bumboCobre)));
  const tem = chimbal.map((c, i) => c || (coberto[i]! && noMeio[i]!));
  // Bumbo e caixa seguidos cobrem várias pancadas: vale se há um deles em cada passo que falta.
  const certos = tem.flatMap((c, i) => (c ? [i] : []));
  const passo = noLugar(certos.slice(1).map((i, k) => horas[i]! - horas[certos[k]!]!), 0.4);
  certos.slice(1).forEach((ate, k) => {
    const de = certos[k]!;
    const passos = Math.round((horas[ate]! - horas[de]!) / (passo || Infinity));
    if (passos < 2 || passos > 5) return;
    const largura = (horas[ate]! - horas[de]!) / passos;
    const faltam = Array.from({ length: passos - 1 }, (_, n) => horas.findIndex((t, i) => coberto[i] && Math.abs(t - horas[de]! - largura * (n + 1)) < 0.04));
    if (faltam.every((i) => i >= 0)) for (const i of faltam) tem[i] = true;
  });
  return tem;
}

/** Prato de ataque é o que continua soando bem depois da pancada. Se quase todos continuam, é chimbal aberto ou condução. */
function pratosDeAtaque({ linhas, dados }: ReturnType<typeof espectro>, ataques: number[], chimbal: boolean[]): boolean[] {
  const agudos = [...ESTEIRA, ...BRILHO];
  const chiado = (q: number) => (q < 0 || q >= linhas ? 0 : media(dados.subarray(q * FAIXAS, (q + 1) * FAIXAS), agudos));
  const sobra = ataques.map((q) => { let s = Infinity; for (let k = Math.round(0.1 * POR_SEGUNDO); k < 0.3 * POR_SEGUNDO; k += 1) s = Math.min(s, chiado(q + k)); return s; });
  const picos = ataques.filter((_, i) => chimbal[i]).map((q) => Math.max(chiado(q), chiado(q + 3)));
  const comum = noLugar(picos, 0.5);
  const fica = ataques.map((q, i) => sobra[i]! > 0.3 * comum && sobra[i]! > 3 * chiado(q - 5) && comum > 0);
  return fica.filter(Boolean).length > Math.max(2, picos.length / 4) ? fica.map(() => false) : fica;
}
