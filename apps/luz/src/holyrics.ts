import { chaveDaLetra, lerLetra, ondeEsta, pedacoDaVez, type Andamento, type Culto, type Letra, type PedacoDaLetra } from '@mgb/contratos';
import { z } from 'zod';

/**
 * Holyrics comandado pela faixa guia, pela API Server dele (https://github.com/holyrics/API-Server), na rede da igreja.
 * Abre a música quando a contagem começa e vai para o slide da parte. Não cria nem muda nada no Holyrics.
 */

export interface CadastroHolyrics { endereco: string; token: string }

/** O que marcar em "gerenciar permissões" ao criar o token. */
export const PERMISSOES = ['GetSongPlaylist', 'SearchSong', 'ShowSong', 'GetCurrentPresentation', 'ActionGoToIndex'] as const;

const Musica = z.object({ id: z.coerce.string(), title: z.string().default(''), artist: z.string().nullish() });
type Musica = z.infer<typeof Musica>;
const Apresentacao = z.object({
  id: z.coerce.string().nullish(), song_id: z.coerce.string().nullish(), type: z.string().nullish(), slide_number: z.number().nullish(),
  slides: z.array(z.object({ number: z.number(), text: z.string().nullish(), slide_description: z.string().nullish() })).nullish(),
}).nullish();

/** "Grande é o Senhor (Ao vivo)" e "GRANDE E O SENHOR" são a mesma. */
const chaveDoTitulo = (t: string) => chaveDaLetra(t.replace(/\([^)]*\)/g, ' ')) || chaveDaLetra(t);

export function acharMusica(lista: Musica[], titulo: string, interprete?: string | null): Musica | null {
  const iguais = lista.filter((m) => chaveDoTitulo(m.title) === chaveDoTitulo(titulo));
  const quem = interprete && chaveDaLetra(interprete);
  return iguais.find((m) => quem && m.artist && chaveDaLetra(m.artist) === quem) ?? iguais[0] ?? null;
}

/**
 * De que parte é cada slide. Vale a descrição que está no Holyrics. Se a música não tem nenhuma, procura o texto do
 * slide na letra guardada no app, sempre para a frente: o segundo refrão não volta para o primeiro.
 */
export function partesDosSlides(slides: { texto: string; descricao: string | null }[], letra: string | null): PedacoDaLetra[] {
  if (slides.some((s) => s.descricao)) return slides.map((s) => ({ parte: s.descricao, texto: s.texto }));
  const partes: { nome: string; texto: string }[] = [];
  for (const l of lerLetra(letra ?? '')) {
    if (l.tipo === 'secao') partes.push({ nome: l.nome, texto: ' ' });
    else if (l.tipo !== 'vazia' && partes.length) partes.at(-1)!.texto += `${chaveDaLetra(l.palavras.flat().map((t) => t.texto).join(''))} `;
  }
  let atual = 0;
  return slides.map((s) => {
    const linha = chaveDaLetra(s.texto.split('\n').find((x) => x.trim()) ?? '');
    const tem = (p: { texto: string }) => !!linha && p.texto.includes(` ${linha} `);
    const depois = partes.findIndex((p, i) => i >= atual && tem(p));
    const onde = depois >= 0 ? depois : partes.findIndex(tem);
    if (onde < 0) return { parte: null, texto: s.texto };
    atual = onde;
    return { parte: partes[onde]!.nome, texto: s.texto };
  });
}

export class Holyrics {
  /** Para a página de quem opera. Vazio = tudo certo. */
  aviso = 'Ainda não falei com o Holyrics.';
  private culto: Culto | null = null;
  private letras: Letra[] = [];
  private ocupado = false;
  private esperarAte = 0;
  /** A música que a banda está tocando agora: o que já foi aberto e em que slide está. */
  private vez: { musica: number; id: string | null; slides: PedacoDaLetra[]; slide: number | null; largou: boolean } | null = null;

  constructor(private readonly cadastro: CadastroHolyrics) {}

  /** `letras` nulas = não deu para baixar: ficam as de antes. */
  usar(culto: Culto, letras: Letra[] | null) {
    if (culto.id !== this.culto?.id) this.letras = [];
    this.culto = culto;
    if (letras) this.letras = letras;
  }

  /** Entre as músicas: diz quais músicas do repertório o Holyrics não tem. */
  async conferir() {
    if (this.vez) return;
    let aviso = '';
    try {
      const faltam: string[] = [];
      for (const m of this.culto?.repertorio ?? []) if (!(await this.achar(m.titulo, m.versao?.interprete))) faltam.push(m.titulo);
      if (faltam.length) aviso = `Não achei no Holyrics: ${faltam.join(', ')}. O título precisa ser igual.`;
    } catch (e) { aviso = (e as Error).message; }
    // A banda pode ter começado durante a consulta: o aviso da música vale mais.
    if (!this.vez) this.aviso = aviso;
  }

  /** Chamado o tempo todo. Um pedido por vez: se o Holyrics atrasar, vale o slide mais novo. */
  seguir(a: Andamento | null, agora: number) {
    const tocando = a && ondeEsta(a, agora).fase !== 'fim' ? a : null;
    if (!tocando) { if (!this.ocupado) this.vez = null; return; }
    if (this.ocupado || Date.now() < this.esperarAte) return;
    if (this.vez?.musica !== tocando.musica) { this.ocupar(() => this.abrir(tocando)); return; }
    const { slides, slide, largou, id } = this.vez;
    if (largou || !id) return;
    const alvo = pedacoDaVez(slides, tocando, agora)?.pedaco ?? null;
    // Solo e introdução não têm slide: fica o que está na tela.
    if (alvo !== null && alvo !== slide) this.ocupar(() => this.ir(alvo));
  }

  private ocupar(fazer: () => Promise<void>) {
    this.ocupado = true;
    fazer().catch((e: Error) => { this.aviso = e.message; this.esperarAte = Date.now() + 1000; }).finally(() => { this.ocupado = false; });
  }

  private async abrir(a: Andamento) {
    const item = this.culto?.repertorio.find((r) => r.ordem === a.musica);
    const achada = await this.achar(a.titulo, item?.versao?.interprete);
    if (!achada) {
      this.vez = { musica: a.musica, id: null, slides: [], slide: null, largou: false };
      this.aviso = `Não achei "${a.titulo}" no Holyrics. O título precisa ser igual.`;
      return;
    }
    let atual = await this.atual(true);
    if (!ehEsta(atual, achada.id)) {
      await this.pedir('ShowSong', { id: achada.id });
      for (let i = 0; i < 10 && !ehEsta(atual, achada.id); i += 1) {
        await new Promise((r) => setTimeout(r, 100));
        atual = await this.atual(true);
      }
      if (!ehEsta(atual, achada.id)) throw new Error(`O Holyrics não abriu "${a.titulo}".`);
    }
    const letra = this.letras.find((l) => l.versaoId === item?.versao?.id)?.conteudo ?? null;
    const slides = partesDosSlides((atual?.slides ?? []).map((s) => ({ texto: s.text ?? '', descricao: s.slide_description?.trim() || null })), letra);
    this.vez = { musica: a.musica, id: achada.id, slides, slide: atual?.slide_number ? atual.slide_number - 1 : null, largou: false };
    this.aviso = slides.some((s) => s.parte) ? '' : `"${a.titulo}" está aberta, mas os slides não dizem de que parte são. Passe na mão ou marque a descrição dos slides no Holyrics.`;
  }

  private async ir(slide: number) {
    const vez = this.vez!;
    // Se quem opera pôs outra coisa na tela, a tela é dessa pessoa até a próxima música.
    if (!ehEsta(await this.atual(false), vez.id!)) {
      vez.largou = true;
      this.aviso = 'Outra coisa está na tela do Holyrics. Volto a passar a letra na próxima música.';
      return;
    }
    await this.pedir('ActionGoToIndex', { index: slide });
    vez.slide = slide;
    this.aviso = '';
  }

  private async achar(titulo: string, interprete?: string | null): Promise<Musica | null> {
    const lista = z.array(Musica).nullish();
    const daLista = acharMusica(lista.parse(await this.pedir('GetSongPlaylist')) ?? [], titulo, interprete);
    return daLista ?? acharMusica(lista.parse(await this.pedir('SearchSong', { text: titulo, artist: false, note: false })) ?? [], titulo, interprete);
  }

  private async atual(slides: boolean) {
    return Apresentacao.parse(await this.pedir('GetCurrentPresentation', slides ? { include_slides: true } : {}));
  }

  async pedir(acao: string, corpo: object = {}): Promise<unknown> {
    let r: Response;
    try {
      r = await fetch(`${this.cadastro.endereco}/api/${acao}?token=${encodeURIComponent(this.cadastro.token)}`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(3000),
      });
    } catch { throw new Error('Sem contato com o Holyrics. Confira se ele está aberto e com o API Server ligado.'); }
    const d = await r.json().catch(() => null) as { status?: string; error?: unknown; data?: unknown } | null;
    if (d?.status === 'ok') return d.data;
    const motivo = typeof d?.error === 'string' ? d.error : `código ${r.status}`;
    throw new Error(r.status === 401 || /token|permission|unauthorized/i.test(motivo)
      ? `O Holyrics recusou (${motivo}). Confira o token e se ele permite ${acao}.` : `O Holyrics respondeu com erro em ${acao}: ${motivo}.`);
  }
}

const ehEsta = (p: z.infer<typeof Apresentacao>, id: string) => p?.type === 'song' && (p.song_id === id || p.id === id);
