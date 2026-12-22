import { lerLetra, type ParteMapa } from '@mgb/contratos';
import { simples } from './dados';
import { lerMomento } from './trechos-do-video';

/** Nomes de parte que as pessoas escrevem nas cifras, e como o app chama. Nulo = o nome fica como foi escrito. */
const CONHECIDAS: [RegExp, string | null][] = [
  [/^(?:pre[- ]?refrao|pre[- ]?coro|pre[- ]?chorus)\b/, 'Pré-refrão'],
  [/^(?:refrao|coro|chorus)\b/, 'Refrão'],
  [/^(?:intro|introducao|introduction)\b/, 'Introdução'],
  [/^(?:verso|verse|estrofe)\b/, 'Verso'],
  [/^(?:ponte|bridge)\b/, 'Ponte'],
  [/^(?:instrumental|solo|interludio|interlude)\b/, 'Instrumental'],
  [/^ministracao\b/, 'Ministração'],
  [/^(?:final|fim|outro|ending|coda)\b/, 'Final'],
  [/^(?:primeira|segunda|terceira|quarta) parte\b/, null],
  [/^(?:parte|tag|vamp)\b/, null],
];

/** "Refrão (2x)", "Refrão x2" e "Refrão 2 vezes" → 2. "Verso 2" é o segundo verso, não uma repetição. */
const REPETE = /\s*[([]?\s*(?:(\d{1,2})\s*(?:x|vezes)|x\s*(\d{1,2}))\s*[)\]]?\s*$/i;

const REPETE_SO = /^(?:\d{1,2}\s*(?:x|vezes)|x\s*\d{1,2})$/i;

/** O nome da parte como o app chama e quantas vezes ela vai. Nulo se não parece uma parte. */
export function lerNomeDaParte(escrito: string): { parte: string; vezes: number } | null {
  const r = REPETE.exec(escrito);
  const nome = (r ? escrito.slice(0, r.index) : escrito).replace(/:$/, '').trim();
  const s = simples(nome);
  const achada = CONHECIDAS.find(([padrao]) => padrao.test(s));
  if (!achada) return null;
  const resto = achada[1] ? s.replace(achada[0], '').trim() : '';
  // Só o número ou a letra continua ("Verso 2", "Ponte B"); "Refrão final" fica como a pessoa escreveu.
  const parte = (achada[1] === null || (resto && !/^[\da-z]$/.test(resto)) ? nome : `${achada[1]}${resto ? ` ${resto.toUpperCase()}` : ''}`).slice(0, 30);
  return { parte, vezes: Math.min(16, Math.max(1, Number(r?.[1] ?? r?.[2] ?? 1))) };
}

/** Mapa da canção pelas partes escritas na cifra, na ordem. Partes iguais seguidas viram repetição. O que não parece parte volta em `fora`. */
export function mapaDaCifra(conteudo: string): { mapa: ParteMapa[]; fora: string[] } {
  const mapa: ParteMapa[] = [];
  const fora: string[] = [];
  for (const l of lerLetra(conteudo)) {
    if (l.tipo !== 'secao') continue;
    const lida = lerNomeDaParte(l.nome);
    if (!lida) { if (!fora.includes(l.nome)) fora.push(l.nome); continue; }
    const { parte, vezes } = lida;
    const ultima = mapa.at(-1);
    if (ultima?.parte === parte && ultima.vezes + vezes <= 16) ultima.vezes += vezes;
    else if (mapa.length < 40) mapa.push({ parte, vezes });
  }
  return { mapa, fora };
}

export const mapaEscrito = (mapa: ParteMapa[]) => mapa.map((p) => `${p.parte}${p.vezes > 1 ? ` ${p.vezes}x` : ''}`).join(' · ');

/** Vírgula, ponto e vírgula, linha, seta ou traço solto separam as partes; dentro de parênteses, não. */
const SEPARA = /(?:[,;\n·→>]|\s[-–—]\s)(?![^()]*\))/u;

const TEMPO = '\\(?((?:\\d:)?\\d{1,2}:\\d{2})\\)?';
const TEMPO_ANTES = new RegExp(`^\\s*${TEMPO}\\s*(?:[-–—]\\s*)?(?=\\S)`, 'u');
const TEMPO_DEPOIS = new RegExp(`\\s*(?:[-–—]\\s*)?${TEMPO}\\s*$`, 'u');

/** Capítulo de vídeo, "0:25 - Verso" ou "Verso - 0:25": o traço não separa duas partes. */
const juntarTempo = (linha: string) => linha.replace(TEMPO_ANTES, '$1 ').replace(TEMPO_DEPOIS, ' $1');

/** Lê "Intro, Verso, 2x Refrão, Ponte (só voz), Refrão 3x". Nome que o app não conhece fica como foi escrito.
 * Serve também a lista de capítulos do vídeo, com o tempo de cada parte. */
export function lerMapaEscrito(texto: string): ParteMapa[] {
  const mapa: ParteMapa[] = [];
  for (const bruto of texto.split('\n').map(juntarTempo).join('\n').split(SEPARA)) {
    const tempo = TEMPO_ANTES.exec(bruto) ?? TEMPO_DEPOIS.exec(bruto);
    const noVideo = tempo ? lerMomento(tempo[1]!) : null;
    const pedaco = tempo ? bruto.replace(tempo[0], '') : bruto;
    // "2x Refrão" vira "Refrão 2x"; "1. Verso" perde o número da lista.
    const escrito = pedaco.trim().replace(/^\d{1,2}[.)]\s+/, '').replace(/^(\d{1,2})\s*x\s+(.+)$/i, '$2 $1x');
    const nota = /\(([^()]*)\)/g;
    // O que está entre parênteses é dinâmica, menos quando é a repetição: "(2x)".
    const observacao = [...escrito.matchAll(nota)].map((n) => n[1]!.trim()).filter((n) => n && !REPETE_SO.test(n)).join(', ').slice(0, 120);
    const nome = escrito.replace(nota, (tudo, dentro: string) => (REPETE_SO.test(dentro.trim()) ? tudo : ' ')).replace(/\s+/g, ' ').trim();
    if (!nome) continue;
    const r = REPETE.exec(nome);
    const semRepetir = (r ? nome.slice(0, r.index) : nome).trim().slice(0, 30);
    const lida = lerNomeDaParte(nome) ?? { parte: semRepetir, vezes: Math.min(16, Math.max(1, Number(r?.[1] ?? r?.[2] ?? 1))) };
    if (lida.parte && mapa.length < 40) mapa.push({ ...lida, ...(observacao ? { observacao } : {}), ...(typeof noVideo === 'number' ? { noVideo } : {}) });
  }
  return mapa;
}

/** Ao trocar o mapa, cada parte de mesmo nome aproveita compassos, luz e quem toca do mapa de antes, na ordem em que aparecem. */
export function aproveitar(novo: ParteMapa[], antes: ParteMapa[]): ParteMapa[] {
  const vistas = new Map<string, number>();
  return novo.map((p) => {
    const iguais = antes.filter((a) => a.parte === p.parte);
    const n = vistas.get(p.parte) ?? 0;
    vistas.set(p.parte, n + 1);
    const base = iguais[Math.min(n, iguais.length - 1)];
    if (!base) return p;
    // O momento do vídeo é só daquela vez: a parte que a mais entrou no mapa não tem.
    const { noVideo: deAntes, ...resto } = base;
    const noVideo = p.noVideo ?? (n < iguais.length ? deAntes : undefined);
    return { ...resto, vezes: p.vezes, ...(p.observacao ? { observacao: p.observacao } : {}), ...(noVideo === undefined ? {} : { noVideo }) };
  });
}
