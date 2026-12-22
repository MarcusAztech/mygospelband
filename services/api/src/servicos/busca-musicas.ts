import type { MusicaEncontrada } from '@mgb/contratos';
import { VERSAO } from '../config.js';
import { separarTitulo, type Buscar } from './links.js';

/**
 * Procura gravações no MusicBrainz: título, artista e duração, dados de domínio público (CC0).
 * Nunca traz letra, cifra ou áudio. Regras deles: um pedido por segundo para o app inteiro,
 * nome do app no User-Agent e plano pago para uso comercial.
 */
const ENDERECO = 'https://musicbrainz.org/ws/2/recording?fmt=json&limit=40&query=';
const AGENTE = `MyGospelBand/${VERSAO} ( https://github.com/marcusaztech/mygospelband )`;
const INTERVALO_MS = 1100;
const FILA_MAXIMA = 6;
const GUARDADAS = 500;
const VALIDADE_MS = 24 * 60 * 60 * 1000;

interface Gravacao { title?: unknown; length?: unknown; disambiguation?: unknown; 'artist-credit'?: { name?: unknown; joinphrase?: unknown }[] }
export type BuscarComAgente = (url: string, opcoes: Parameters<Buscar>[1] & { headers: Record<string, string> }) => ReturnType<Buscar>;

const chaveDe = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export class BuscaMusicas {
  private guardadas = new Map<string, { em: number; itens: MusicaEncontrada[] }>();
  private emCurso = new Map<string, Promise<MusicaEncontrada[]>>();
  private proxima = 0;

  constructor(private readonly buscar: BuscarComAgente = fetch, private readonly intervaloMs = INTERVALO_MS) {}

  /** Nulo = a fila está cheia ou o MusicBrainz não respondeu. */
  async procurar(termo: string): Promise<MusicaEncontrada[] | null> {
    const chave = chaveDe(termo);
    if (!chave) return [];
    const g = this.guardadas.get(chave);
    if (g && Date.now() - g.em < VALIDADE_MS) return g.itens;
    const outra = this.emCurso.get(chave);
    if (outra) return outra.catch(() => null);
    const espera = Math.max(0, this.proxima - Date.now());
    if (espera > 0 && espera >= FILA_MAXIMA * this.intervaloMs) return null;
    this.proxima = Date.now() + espera + this.intervaloMs;
    const pedido = this.pedir(chave, espera);
    this.emCurso.set(chave, pedido);
    try {
      const itens = await pedido;
      this.guardadas.delete(chave);
      this.guardadas.set(chave, { em: Date.now(), itens });
      if (this.guardadas.size > GUARDADAS) this.guardadas.delete(this.guardadas.keys().next().value!);
      return itens;
    } catch {
      return null;
    } finally {
      this.emCurso.delete(chave);
    }
  }

  private async pedir(chave: string, espera: number): Promise<MusicaEncontrada[]> {
    if (espera > 0) await new Promise((r) => setTimeout(r, espera));
    // A chave só tem letras e números, então nada nela vira comando da busca (AND, aspas, dois-pontos).
    const consulta = chave.split(' ').map((p) => `(recording:${p} OR artist:${p})`).join(' AND ');
    const r = await this.buscar(ENDERECO + encodeURIComponent(consulta), { signal: AbortSignal.timeout(6000), redirect: 'error', headers: { 'user-agent': AGENTE, accept: 'application/json' } });
    if (!r.ok) throw new Error('O MusicBrainz não respondeu.');
    const { recordings } = await r.json() as { recordings?: Gravacao[] };
    return (Array.isArray(recordings) ? recordings : []).flatMap(paraMusica).filter(semRepetir()).slice(0, 12);
  }
}

function paraMusica(g: Gravacao): MusicaEncontrada[] {
  if (typeof g.title !== 'string' || !g.title.trim()) return [];
  const credito = Array.isArray(g['artist-credit']) ? g['artist-credit'] : [];
  const interprete = credito.map((a) => `${typeof a.name === 'string' ? a.name : ''}${typeof a.joinphrase === 'string' ? a.joinphrase : ''}`).join('').trim().slice(0, 120) || null;
  const detalhe = typeof g.disambiguation === 'string' && g.disambiguation ? ` (${g.disambiguation})` : '';
  const { titulo, versao } = separarTitulo(`${interprete ?? '?'} - ${g.title}${detalhe}`.slice(0, 300), null);
  const segundos = typeof g.length === 'number' ? Math.round(g.length / 1000) : 0;
  return [{ titulo: titulo ?? g.title, interprete, versao, duracaoSegundos: segundos >= 10 && segundos <= 3600 ? segundos : null }];
}

/** O mesmo fonograma aparece em vários discos; a primeira aparição é a mais relevante. */
function semRepetir() {
  const vistas = new Set<string>();
  return (m: MusicaEncontrada) => {
    const chave = chaveDe(`${m.titulo}|${m.interprete ?? ''}|${m.versao ?? ''}`);
    if (vistas.has(chave)) return false;
    vistas.add(chave);
    return true;
  };
}
