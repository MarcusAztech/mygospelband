import { tr } from '@/lib/idioma';
import { type COMPASSOS, lerNomeDaParte, type ParteMapa, transporAcorde } from '@mgb/contratos';
import type { Analise, Instrumento, Parte } from '@mgb/escuta';
import { sugerirCapo, type SugestaoCapo } from '../musicas/capo';

/** O que a tela "Ouvir uma gravação" mostra e guarda, tirado da análise. */

type Compasso = (typeof COMPASSOS)[number];

export const NOME_DO_INSTRUMENTO: Record<Instrumento, string> = { voz: 'Voz', bateria: 'Bateria', baixo: 'Baixo', outros: tr('Guitarra, violão e teclado') };
export const NA_FRASE: Record<Instrumento, string> = { voz: 'voz', bateria: 'bateria', baixo: 'baixo', outros: tr('guitarra, violão ou teclado') };
/** Abaixo disso, o instrumento quase não aparece na parte. */
const TOCA = 0.25;

/** "Voz, baixo e guitarra, violão ou teclado. Sem bateria." Nulo sem os instrumentos separados. */
export function quemTocaNaParte(p: Pick<Parte, 'tocam'>, daMusica: readonly Instrumento[]): string | null {
  if (!p.tocam) return null;
  const sem = daMusica.filter((k) => p.tocam![k] < TOCA);
  if (sem.length === 0) return tr('Todos tocam');
  if (sem.length === daMusica.length) return tr('Quase silêncio');
  if (daMusica.length - sem.length === 1) return tr('Só {0}', NA_FRASE[daMusica.find((k) => !sem.includes(k))!]);
  return tr('Sem {0}', sem.map((k) => NA_FRASE[k]).join(tr(' e sem ')));
}

/** Os instrumentos que aparecem em alguma parte da música. */
export const instrumentosDaMusica = (partes: readonly Pick<Parte, 'tocam'>[]): Instrumento[] =>
  (Object.keys(NOME_DO_INSTRUMENTO) as Instrumento[]).filter((k) => partes.some((p) => (p.tocam?.[k] ?? 0) >= TOCA));

/** O último trecho que já começou. */
export function trechoEm<T extends { em: number }>(lista: readonly T[], agora: number): number {
  let i = -1;
  while (i + 1 < lista.length && lista[i + 1]!.em <= agora) i += 1;
  return i;
}

/** Cada gravação guardada ocupa alguns megabytes no navegador. */
export const MAIS_ESCUTAS = 12;
interface Guardada { dono: string; nome: string; quando: string }
/** Onde guardar uma gravação que não é de nenhuma música do cadastro. A de mesmo nome troca a antiga. */
export const chaveDaAvulsa = (lista: readonly Guardada[], base: string, nome: string, agora: number): string => lista.find((e) => e.nome === nome)?.dono ?? `${base}:${agora}`;
/** As que saem para caber no limite, da mais antiga que fica por pouco à mais antiga de todas. */
export const queSobram = <T extends Guardada>(lista: readonly T[]): T[] => [...lista].sort((a, b) => b.quando.localeCompare(a.quando)).slice(MAIS_ESCUTAS);

/** Um pedaço da gravação, em segundos. */
export interface Trecho { de: number; ate: number }
/** Do começo do primeiro compasso ao fim do último, na ordem em que a pessoa tocar neles. */
export const trechoDosCompassos = (compassos: readonly { em: number; ate: number }[], um: number, outro: number): Trecho =>
  ({ de: compassos[Math.min(um, outro)]!.em, ate: compassos[Math.max(um, outro)]!.ate });
/** Para onde ir quando a parte que está repetindo acaba. Nulo enquanto ela toca. */
export const ondeVoltar = (agora: number, volta: Trecho | null): number | null => (volta && agora >= volta.ate ? volta.de : null);

/** Da normal à mais lenta. O tom não muda. */
export const VELOCIDADES = [1, 0.85, 0.7, 0.5];
const VOLTAS_POR_DEGRAU = 2;
/** O estudo de uma parte: começa na mais lenta e sobe um degrau a cada duas voltas. */
export function degrauDaVolta(voltas: number): { velocidade: number; /** Voltas até subir. */ faltam: number; proxima: number | null } {
  const subida = [...VELOCIDADES].reverse();
  const degrau = Math.min(subida.length - 1, Math.floor(voltas / VOLTAS_POR_DEGRAU));
  const proxima = subida[degrau + 1] ?? null;
  return { velocidade: subida[degrau]!, faltam: proxima ? VOLTAS_POR_DEGRAU - (voltas % VOLTAS_POR_DEGRAU) : 0, proxima };
}

/** O acorde de agora e o que vem depois, ou vazio onde não há acorde. */
export function acordesDeAgora(a: Pick<Analise, 'acordes'>, agora: number): { agora: string; depois: string } {
  const i = trechoEm(a.acordes, agora);
  const nome = i >= 0 && agora < a.acordes[i]!.ate ? a.acordes[i]!.nome ?? '' : '';
  return { agora: nome, depois: a.acordes.slice(i + 1).find((x) => x.nome && x.nome !== nome)?.nome ?? '' };
}

/** Os compassos de uma parte, de quatro em quatro. */
export function linhasDaParte(a: Pick<Analise, 'compassos'>, p: Pick<Parte, 'compasso' | 'compassos'>): { em: number; ate: number; texto: string }[][] {
  const todos = a.compassos.slice(p.compasso, p.compasso + p.compassos).map((c) => ({ em: c.em, ate: c.ate, texto: c.acordes.map((x) => x.nome).join(' ') || '%' }));
  return Array.from({ length: Math.ceil(todos.length / 4) }, (_, i) => todos.slice(i * 4, i * 4 + 4));
}

/** As partes no formato do mapa da canção. Partes iguais seguidas viram uma só, com as vezes. */
export function mapaDaEscuta(partes: readonly Pick<Parte, 'nome' | 'compassos'>[]): ParteMapa[] {
  const mapa: ParteMapa[] = [];
  for (const p of partes) {
    const parte = (lerNomeDaParte(p.nome)?.parte ?? p.nome).slice(0, 30);
    const a = mapa.at(-1);
    if (a?.parte === parte && a.compassos === p.compassos && a.vezes < 16) a.vezes += 1;
    else mapa.push({ parte, vezes: 1, compassos: p.compassos });
  }
  return mapa;
}

/** Quantos tempos o cadastro diz que o compasso tem. Nos de colcheia (6/8), cada um conta o BPM de um jeito: a escuta decide. */
export function temposDoCompasso(c: string | null): number | null {
  return c?.endsWith('/4') ? Number(c.split('/')[0]) : null;
}
export const compassoDosTempos = (tempos: number): Compasso | null => (tempos === 4 ? '4/4' : tempos === 3 ? '3/4' : null);

/** Muda o nome de uma parte e o das iguais a ela, que tinham o mesmo nome. */
export function renomear(partes: Parte[], qual: number, nome: string): Parte[] {
  const antes = partes[qual]!;
  return partes.map((p, i) => (i === qual || (p.grupo === antes.grupo && p.nome === antes.nome) ? { ...p, nome } : p));
}

/** Ouvir de novo a mesma gravação não apaga os nomes de antes. "Parte B" é nome provisório, então o novo ganha. */
export function manterNomes(antes: readonly Parte[], novas: Parte[]): Parte[] {
  return novas.map((n) => {
    const igual = antes.find((a) => !/^Parte [A-Z]$/.test(a.nome) && Math.min(a.ate, n.ate) - Math.max(a.em, n.em) > (n.ate - n.em) / 2);
    return igual ? { ...n, nome: igual.nome } : n;
  });
}

/** A casa que poupa pestanas no violão, com a mesma regra das cifras. */
export const capoDaEscuta = (a: Pick<Analise, 'acordes' | 'tom'>): SugestaoCapo | null =>
  sugerirCapo(a.acordes.flatMap(({ nome }) => (nome ? [`[${nome}]`] : [])).join(' '), a.tom, a.tom);
/** Os acordes que a mão faz com o capotraste. O som continua o da gravação. */
export function comCapo<T extends Pick<Analise, 'acordes' | 'compassos'>>(a: T, { casa, tom }: Pick<SugestaoCapo, 'casa' | 'tom'>): T {
  const forma = (nome: string) => transporAcorde(nome, -casa, tom);
  return {
    ...a,
    acordes: a.acordes.map((x) => (x.nome ? { ...x, nome: forma(x.nome) } : x)),
    compassos: a.compassos.map((c) => ({ ...c, acordes: c.acordes.map((x) => ({ ...x, nome: forma(x.nome) })) })),
  };
}

export const NOMES_DE_PARTE = ['Introdução', 'Verso', 'Pré-refrão', 'Refrão', 'Ponte', 'Instrumental', 'Solo', 'Final'] as const;

/** Quanto falta, pelo que já andou. Nulo no começo, quando a conta ainda pularia demais. */
export function minutosQueFaltam(feito: number, passouMs: number): number | null {
  if (feito < 0.05 || passouMs < 5000) return null;
  return Math.max(1, Math.round((passouMs / feito - passouMs) / 60_000));
}

const NOTAS = { sustenido: [tr('Dó'), tr('Dó#'), tr('Ré'), tr('Ré#'), 'Mi', tr('Fá'), tr('Fá#'), tr('Sol'), tr('Sol#'), tr('Lá'), tr('Lá#'), 'Si'], bemol: [tr('Dó'), tr('Ré♭'), tr('Ré'), 'Mi♭', 'Mi', tr('Fá'), tr('Sol♭'), tr('Sol'), tr('Lá♭'), tr('Lá'), 'Si♭', 'Si'] };
/** Com sustenido ou bemol, do jeito que os acordes da música foram escritos. */
export function nomeNaMusica(a: Pick<Analise, 'acordes'>): (nota: number) => string {
  const nomes = NOTAS[a.acordes.some((x) => /^[A-G]b/.test(x.nome ?? '')) ? 'bemol' : 'sustenido'];
  return (nota) => nomes[((nota % 12) + 12) % 12]!;
}
