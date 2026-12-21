import type { Musica, ParteMapa, ServicoMusica, Tema, VersaoMusica } from '@mgb/contratos';

/** Nomes e contas do cadastro de música, sem React, para poder testar. */

export const NOME_TEMA: Record<Tema, string> = {
  adoracao: 'Adoração', celebracao: 'Celebração', ceia: 'Ceia', oferta: 'Oferta', oracao: 'Oração', cruz: 'Cruz',
  espirito_santo: 'Espírito Santo', missoes: 'Missões', natal: 'Natal', pascoa: 'Páscoa', infantil: 'Infantil', hino: 'Hino',
};

export const NOME_SERVICO: Record<ServicoMusica, string> = {
  cifraclub: 'Cifra Club', spotify: 'Spotify', youtube_music: 'YouTube Music', youtube: 'YouTube', outro: 'Link',
};

/** Página de busca de cada serviço. O app só abre o endereço; quem procura e escolhe é a pessoa. */
export const BUSCAS: { servico: ServicoMusica; endereco: (termo: string) => string }[] = [
  { servico: 'cifraclub', endereco: (t) => `https://www.cifraclub.com.br/?q=${encodeURIComponent(t)}` },
  { servico: 'spotify', endereco: (t) => `https://open.spotify.com/search/${encodeURIComponent(t)}` },
  { servico: 'youtube_music', endereco: (t) => `https://music.youtube.com/search?q=${encodeURIComponent(t)}` },
  { servico: 'youtube', endereco: (t) => `https://www.youtube.com/results?search_query=${encodeURIComponent(t)}` },
];

/** Sem acento e sem maiúscula, para a busca achar "Está" digitando "esta". */
export const simples = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Busca por título, autor ou intérprete. Cada palavra precisa aparecer em algum lugar. */
export function filtrarMusicas(lista: Musica[], busca: string, tema: string | null = null): Musica[] {
  const palavras = simples(busca).split(/\s+/).filter(Boolean);
  return lista.filter((m) => {
    if (tema && !m.temas.includes(tema)) return false;
    const texto = simples([m.titulo, ...m.autores, ...m.versoes.map((v) => `${v.nome} ${v.interprete ?? ''}`)].join(' '));
    return palavras.every((p) => texto.includes(p));
  });
}

/** 312 → "5:12" */
export const duracaoTexto = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** "5:12" → 312. Vazio → nulo. Texto que não é duração → undefined. */
export function lerDuracao(t: string): number | null | undefined {
  if (!t.trim()) return null;
  const m = /^(\d{1,2}):([0-5]\d)$/.exec(t.trim());
  if (!m) return undefined;
  const s = Number(m[1]) * 60 + Number(m[2]);
  return s >= 10 && s <= 3600 ? s : undefined;
}

/** "72" → 72. Vazio → nulo. Fora de 30 a 300 → undefined. */
export function lerBpm(t: string): number | null | undefined {
  if (!t.trim()) return null;
  const n = Number(t);
  return Number.isInteger(n) && n >= 30 && n <= 300 ? n : undefined;
}

/** Andamento pelos toques (em ms). Usa os últimos 8; precisa de 3 ou mais. */
export function bpmDosToques(toques: number[]): number | null {
  const t = toques.slice(-8);
  if (t.length < 3) return null;
  const bpm = Math.round(60_000 / ((t[t.length - 1]! - t[0]!) / (t.length - 1)));
  return bpm >= 30 && bpm <= 300 ? bpm : null;
}

export const versaoPrincipal = (m: Musica): VersaoMusica | null => m.versoes.find((v) => v.principal) ?? null;

/** Tom que entra no repertório: o da versão, ou o original da música. */
export const tomSugerido = (m: Musica, v: VersaoMusica | null) => v?.tom ?? m.tomOriginal ?? '';

/** "Ao vivo · Banda Tal · 72 BPM · 6/8 · 5:12" */
export function resumoVersao(v: Pick<VersaoMusica, 'nome' | 'interprete' | 'bpm'> & Partial<Pick<VersaoMusica, 'compasso' | 'duracaoSegundos'>>): string {
  return [v.nome, v.interprete, v.bpm && `${v.bpm} BPM`, v.compasso, v.duracaoSegundos && duracaoTexto(v.duracaoSegundos)].filter(Boolean).join(' · ');
}

/** Pulsos de cada compasso no metrônomo. Nos compostos (6/8, 12/8) o BPM conta a semínima pontuada. */
export function pulsosDoCompasso(compasso: string | null): number {
  const [cima, baixo] = (compasso ?? '4/4').split('/').map(Number);
  return baixo === 8 && cima! % 3 === 0 ? cima! / 3 : cima!;
}

/** Segundos da música pelo mapa. Nulo se falta o BPM ou os compassos de alguma parte. */
export function duracaoDoMapa(mapa: ParteMapa[], bpm: number | null, compasso: string | null): number | null {
  if (!bpm || mapa.length === 0 || mapa.some((p) => !p.compassos)) return null;
  const compassos = mapa.reduce((s, p) => s + p.vezes * p.compassos!, 0);
  return Math.round((compassos * pulsosDoCompasso(compasso) * 60) / bpm);
}
