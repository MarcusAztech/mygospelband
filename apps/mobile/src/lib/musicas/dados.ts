import { tr, LOCALE } from '@/lib/idioma';
import { pulsosDoCompasso, type LinkMusica, type Musica, type ParteMapa, type ServicoMusica, type SugestaoMusica, type Tema, type UsoMusica, type VersaoMusica, type VezesDaMusica } from '@mgb/contratos';
import { numeroNoHinario, numeroProcurado } from './hinario';

export { pulsosDoCompasso };

/** Nomes e contas do cadastro de música, sem React, para poder testar. */

export const NOME_TEMA: Record<Tema, string> = {
  adoracao: tr('Adoração'), celebracao: tr('Celebração'), ceia: tr('Ceia'), oferta: tr('Oferta'), oracao: tr('Oração'), cruz: tr('Cruz'),
  espirito_santo: tr('Espírito Santo'), missoes: tr('Missões'), natal: tr('Natal'), pascoa: tr('Páscoa'), infantil: tr('Infantil'), hino: tr('Hino'),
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

/** Busca por título, autor, intérprete ou número do hino. Cada palavra precisa aparecer em algum lugar. */
export function filtrarMusicas(lista: Musica[], busca: string, tema: string | null = null): Musica[] {
  const palavras = simples(busca).split(/\s+/).filter(Boolean);
  const hino = numeroProcurado(busca);
  return lista.filter((m) => {
    if (tema && !m.temas.includes(tema)) return false;
    if (hino && numeroNoHinario(m) === hino) return true;
    const texto = simples([m.titulo, ...m.autores, ...m.versoes.map((v) => `${v.nome} ${v.interprete ?? ''}`)].join(' '));
    return palavras.every((p) => texto.includes(p));
  });
}

/** As músicas que a igreja cadastrou ou já toca vêm antes do catálogo público. Dentro de cada grupo, a ordem fica. */
export function daIgrejaPrimeiro(lista: Musica[]): Musica[] {
  return [...lista.filter(nossa), ...lista.filter((m) => !nossa(m))];
}

/** A igreja cadastrou a música ou já indicou uma versão dela. */
export const nossa = (m: Musica): boolean => m.camada === 'igreja' || m.versoes.some((v) => v.daIgreja);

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

export const versaoPrincipal = (m: Pick<Musica, 'versoes'>): VersaoMusica | null => m.versoes.find((v) => v.principal) ?? null;

/** Tom que entra no repertório: o da versão, ou o original da música. */
export const tomSugerido = (m: Pick<Musica, 'tomOriginal'>, v: VersaoMusica | null) => v?.tom ?? m.tomOriginal ?? '';

/** "Ao vivo · Banda Tal · 72 BPM · 6/8 · 5:12" */
export function resumoVersao(v: Pick<VersaoMusica, 'nome' | 'interprete' | 'bpm'> & Partial<Pick<VersaoMusica, 'compasso' | 'duracaoSegundos'>>): string {
  // Sem nome próprio, a versão leva o do artista: não repete.
  return [v.nome, v.interprete !== v.nome && v.interprete, v.bpm && `${v.bpm} BPM`, v.compasso, v.duracaoSegundos && duracaoTexto(v.duracaoSegundos)].filter(Boolean).join(' · ');
}

/** Segundos da música pelo mapa. Nulo se falta o BPM ou os compassos de alguma parte. */
export function duracaoDoMapa(mapa: ParteMapa[], bpm: number | null, compasso: string | null): number | null {
  if (!bpm || mapa.length === 0 || mapa.some((p) => !p.compassos)) return null;
  const compassos = mapa.reduce((s, p) => s + p.vezes * p.compassos!, 0);
  return Math.round((compassos * pulsosDoCompasso(compasso) * 60) / bpm);
}

/** "Sugerida por Ana" ou "Sugerida por Ana, Beto e mais 2". */
export function textoSugestao(s: SugestaoMusica | null | undefined): string | null {
  if (!s?.por.length) return null;
  const nomes = s.por.map((p) => p.nome.split(' ')[0]);
  if (nomes.length <= 2) return tr('Sugerida por {0}', nomes.join(tr(' e ')));
  return tr('Sugerida por {0} e mais {1}', nomes.slice(0, 2).join(', '), nomes.length - 2);
}

/** Os recados de quem pediu, com o primeiro nome. No máximo dois, para caber no cartão. */
export const recadosDaSugestao = (s: SugestaoMusica | null | undefined): string[] =>
  (s?.por ?? []).filter((p) => p.recado).slice(0, 2).map((p) => `${p.nome.split(' ')[0]}: “${p.recado}”`);

/** Uma linha do "Nos cultos": a data, com aviso se ainda vai acontecer, e como foi tocada. */
export function textoDaVez(v: VezesDaMusica['itens'][number], agora: Date): { quando: string; como: string } {
  const d = new Date(v.data);
  const data = d.toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric' });
  return {
    quando: `${data}${v.titulo ? ` · ${v.titulo}` : ''}${d > agora ? tr(' (marcada)') : ''}`,
    como: [v.tom && tr('Tom {0}', v.tom), v.versao, v.canta && `${v.canta} ${d > agora ? tr('vai cantar') : tr('cantou')}`].filter(Boolean).join(' · '),
  };
}

/** As que a banda pediu, da mais pedida para a menos. */
export const sugeridas = (lista: Musica[]): Musica[] =>
  lista.filter((m) => m.sugestao?.por.length).sort((a, b) => b.sugestao!.por.length - a.sugestao!.por.length);

const inicioDoDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const diasEntre = (antes: Date, depois: Date) => Math.round((inicioDoDia(depois) - inicioDoDia(antes)) / 86_400_000);

/** "hoje", "ontem", "há 5 dias", "há 3 semanas", "há 4 meses". */
export function haQuanto(iso: string, agora: Date): string {
  const dias = Math.max(0, diasEntre(new Date(iso), agora));
  if (dias < 2) return dias === 0 ? tr('hoje') : tr('ontem');
  if (dias < 14) return tr('há {0} dias', dias);
  if (dias < 60) return tr('há {0} semanas', Math.floor(dias / 7));
  if (dias < 365) return tr('há {0} meses', Math.floor(dias / 30));
  const anos = Math.floor(dias / 365);
  return anos === 1 ? tr('há 1 ano') : tr('há {0} anos', anos);
}

/** "Tocada há 3 semanas em A · 4 vezes em 6 meses · marcada para 28/12". Nulo se a música nunca entrou em culto. */
export function textoUso(uso: UsoMusica | undefined, agora = new Date()): string | null {
  if (!uso) return null;
  const partes = [
    uso.ultimaVez && `${tr('Tocada {0}', haQuanto(uso.ultimaVez, agora))}${uso.ultimoTom ? tr(' em {0}', uso.ultimoTom) : ''}`,
    uso.vezesRecentes > 1 && tr('{0} vezes em 6 meses', uso.vezesRecentes),
    uso.proximaVez && tr('marcada para {0}', new Date(uso.proximaVez).toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit' })),
  ].filter(Boolean).join(' · ');
  return partes ? partes[0]!.toUpperCase() + partes.slice(1) : null;
}

/** As que a igreja toca ou está aprendendo: guardada só aparece quando alguém procura. */
export const emUso = (m: Musica): boolean => m.situacao !== 'guardada';

export const NOME_SITUACAO = { aprendendo: tr('Aprendendo'), guardada: tr('Guardada') } as const;

/** As que a banda está aprendendo: primeiro as já marcadas para um culto, da mais próxima para a mais distante. */
export const aprendendo = (lista: Musica[]): Musica[] => lista
  .filter((m) => m.situacao === 'aprendendo')
  .sort((a, b) => (a.uso?.proximaVez ?? '9999').localeCompare(b.uso?.proximaVez ?? '9999') || a.titulo.localeCompare(b.titulo));

/** Onde ouvir a versão que a igreja toca. */
export function linkParaOuvir(m: Musica): LinkMusica | null {
  const links = (versaoPrincipal(m) ?? m.versoes[0])?.links ?? [];
  return (['youtube', 'youtube_music', 'spotify'] as const).map((s) => links.find((l) => l.servico === s)).find((l) => !!l) ?? null;
}

/** Dias sem tocar para a música entrar em "Faz tempo que não toca". */
export const DIAS_FAZ_TEMPO = 45;

/** As que a igreja já tocou, não toca há um tempo e não estão marcadas, da mais esquecida para a mais recente. */
export function fazTempo(lista: Musica[], agora = new Date()): Musica[] {
  return lista
    .filter((m) => emUso(m) && m.uso?.ultimaVez && !m.uso.proximaVez && diasEntre(new Date(m.uso.ultimaVez), agora) >= DIAS_FAZ_TEMPO)
    .sort((a, b) => a.uso!.ultimaVez!.localeCompare(b.uso!.ultimaVez!));
}

/** "Falta indicar o tom e a duração". Nulo se a música da igreja já tem os dois, ou se ela é só do catálogo público. */
export function oQueFalta(m: Musica): string | null {
  if (m.camada !== 'igreja' && !m.versoes.some((v) => v.daIgreja)) return null;
  const v = versaoPrincipal(m);
  const falta = [
    !tomSugerido(m, v) && tr('o tom'),
    !(v && (v.duracaoSegundos ?? duracaoDoMapa(v.mapa, v.bpm, v.compasso))) && tr('a duração'),
  ].filter(Boolean);
  return falta.length ? tr('Falta indicar {0}', falta.join(tr(' e '))) : null;
}

/** As da igreja que faltam completar: primeiro as marcadas para os próximos cultos, depois as mais tocadas. */
export const incompletas = (lista: Musica[]): Musica[] => porUrgencia(lista.filter((m) => emUso(m) && oQueFalta(m)));

/** Na sequência de completar entram também as sem compositor, as sem andamento e as sem link para ouvir: são pedidos ali, mas não travam o repertório. */
export const paraCompletar = (lista: Musica[]): Musica[] => porUrgencia(lista.filter((m) => emUso(m) && (oQueFalta(m) || semAutor(m) || (nossa(m) && (semAndamento(m) || semLink(m))))));

export const semAutor = (m: Musica): boolean => m.camada === 'igreja' && m.autores.length === 0;

/** O andamento serve ao metrônomo, à troca por parecidas e à ordem das sugestões. */
export const semAndamento = (m: Musica): boolean => !(versaoPrincipal(m)?.bpm ?? m.bpm);

/** Sem link em nenhuma versão, a banda não tem o que ouvir em Ensaiar. */
export const semLink = (m: Musica): boolean => m.versoes.every((v) => v.links.length === 0);

/** Músicas da igreja sem cifra em nenhuma versão, com a versão em que vale escrever. As do próximo culto vêm antes. */
export function semCifra(lista: Musica[], comLetra: ReadonlySet<string>): { musica: Musica; versao: VersaoMusica }[] {
  return porUrgencia(lista.filter(emUso)).flatMap((musica) => {
    const daIgreja = musica.versoes.filter((v) => v.daIgreja);
    const versao = daIgreja.find((v) => v.principal) ?? daIgreja[0];
    return versao && !musica.versoes.some((v) => comLetra.has(v.id)) ? [{ musica, versao }] : [];
  });
}

function porUrgencia(lista: Musica[]): Musica[] {
  const marcada = (m: Musica) => m.uso?.proximaVez ?? '9999';
  return [...lista].sort((a, b) => marcada(a).localeCompare(marcada(b)) || (b.uso?.vezesRecentes ?? 0) - (a.uso?.vezesRecentes ?? 0));
}

/** Tempo de música do repertório. Usa a duração da versão ou, sem ela, a conta pelo mapa da canção. */
export function tempoDoRepertorio(versoes: (Pick<VersaoMusica, 'duracaoSegundos' | 'mapa' | 'bpm' | 'compasso'> | null | undefined)[]): { segundos: number; semTempo: number } {
  const tempos = versoes.map((v) => (v ? v.duracaoSegundos ?? duracaoDoMapa(v.mapa, v.bpm, v.compasso) : null));
  return { segundos: tempos.reduce<number>((s, t) => s + (t ?? 0), 0), semTempo: tempos.filter((t) => t === null).length };
}

/** "Cerca de 24 min de música, sem contar 2 que não têm duração". Nulo se nenhuma tem. */
export function textoTempo({ segundos, semTempo }: { segundos: number; semTempo: number }): string | null {
  if (segundos === 0) return null;
  const min = Math.max(1, Math.round(segundos / 60));
  const quanto = min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
  return `${tr('Cerca de {0} de música', quanto)}${semTempo ? (semTempo === 1 ? tr(', sem contar 1 que não tem duração') : tr(', sem contar {0} que não têm duração', semTempo)) : ''}`;
}

/**
 * Grupos de músicas com o mesmo nome, sem contar acento, pontuação e o que vem entre parênteses.
 * Só entram grupos com alguma música da igreja, porque só ela pode ser juntada. Em cada grupo,
 * a mais indicada para ficar vem primeiro: a mais tocada, depois a com mais versões.
 */
export function mesmoNome(lista: Musica[]): Musica[][] {
  const chave = (t: string) => simples(t).replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const grupos = new Map<string, Musica[]>();
  for (const m of lista) {
    const c = chave(m.titulo) || simples(m.titulo);
    grupos.set(c, [...(grupos.get(c) ?? []), m]);
  }
  const vezes = (m: Musica) => (m.uso?.vezesRecentes ?? 0) + (m.uso?.proximaVez ? 1 : 0);
  return [...grupos.values()]
    .filter((g) => g.length > 1 && g.some((m) => m.camada === 'igreja'))
    .map((g) => [...g].sort((a, b) => vezes(b) - vezes(a) || b.versoes.length - a.versoes.length));
}
