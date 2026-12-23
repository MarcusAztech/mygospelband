import { ANEIS, aneisNoPalco, blocosDaParte, cenaDaParte, coresNoPalco, LUZ_GERAL, msDaParte, msDoPulso, ondeEsta, type Andamento, type CenaLuz, type Culto, type ItemRepertorio, type ParteMapa, type PontoPalco } from '@mgb/contratos';

/** O que cada ponto de um aparelho mostra: cor (#RRGGBB) e anel, o passo em que ele entra quando a luz respira. */
export interface Quadro {
  cores: string[]; aneis: number[]; intensidade: number;
  /** Com ele, o moving anda entre os dois pontos guardados; é o tempo de ida, em ms. Sem ele, fica parado no palco. */
  varrer?: number | undefined;
}

/** Para onde o moving aponta: fração do giro (pan) e da inclinação (tilt). */
export interface Mira { pan: number; tilt: number }
/** `palco` ilumina quem está ministrando; `alto` é o ponto do efeito, por cima das pessoas. */
export interface Miras { palco?: Mira | undefined; alto?: Mira | undefined }

/** O que o motor precisa de um aparelho: fita WLED, refletor DMX e o controlador nosso entram pela mesma porta. */
export interface Aparelho {
  /** Um item por ponto de luz, com o lugar dele na foto do palco ou null se ninguém marcou. */
  pontos: (PontoPalco | null)[];
  aplicar(quadro: Quadro, ms: number): void;
  /** Muda só o brilho, do aparelho todo ou apenas dos pontos de um anel. */
  brilhar(porcento: number, ms: number, anel?: number): void;
  /** Só em aparelho com moving: os pontos guardados de cada um e o jeito de apontar na hora. */
  miras?: Miras[];
  mirar?(ponto: number, mira: Mira): void;
}

/** Sem mapa cadastrado, a música inteira usa a luz de um verso. */
const SEM_MAPA: ParteMapa[] = [{ parte: 'Música', vezes: 1 }];
const mapaDe = (m: ItemRepertorio) => (m.versao?.mapa.length ? m.versao.mapa : SEM_MAPA);

/** Toque logo depois da troca automática: a pessoa está acertando o tempo, não pulando uma parte. */
const ACERTO_MS = 1500;
/** Se a pessoa largar o celular no meio da marcação, o palco volta sozinho para a luz do culto. */
const IDENTIFICAR_MS = 120_000;
/** O moving nunca cruza o palco em menos tempo que isto. */
const VARRER_MS = 4000;
/** Atraso que só acontece se o computador dormiu ou travou. */
const TRAVOU_MS = 1000;

/** Em que parte do mapa cai a passada `n` do andamento. O mapa daqui pode ser mais velho que o da banda: aí vale o nome. */
function parteNoMapa(mapa: ParteMapa[], a: Andamento, n: number): number | null {
  const passadas = mapa.flatMap((p, i) => Array.from({ length: p.vezes }, () => i));
  const i = passadas.length === a.partes.length ? passadas[n] : undefined;
  if (i !== undefined && mapa[i]!.parte === a.partes[n]!.nome) return i;
  return blocosDaParte(mapa.map((p) => p.parte), a.partes, n).at(-1) ?? null;
}

/** Guarda em que música e parte o culto está e mantém a luz viva. */
export class Motor {
  private musica = 0;
  private parte = 0;
  private geral = true;
  private relogios = new Map<number, NodeJS.Timeout>();
  private identificando: NodeJS.Timeout | null = null;
  private automatico = false;
  /** Contagem da parte: hora de passar para a próxima e quando foi a última passagem sozinha. */
  private contagem: { relogio: NodeJS.Timeout; fim: number } | null = null;
  private passouSozinhaEm = 0;

  /** Seguindo a faixa guia do app. `naMao`: alguém tocou na página durante a música, e a mão vale até ela acabar. */
  private segueBanda = true;
  private banda: { musica: number; titulo: string; naMao: boolean; posicao: string } | null = null;
  /** Hora deste computador em que caiu um tempo da música, para o pulso da luz bater junto. */
  private grade: number | null = null;

  constructor(private aparelhos: Aparelho[], private culto: Culto | null = null) {}

  /** Troca o culto. O mesmo culto baixado de novo não tira ninguém do lugar. */
  usar(culto: Culto) {
    const antes = JSON.stringify(this.cena());
    const mesmo = culto.id === this.culto?.id;
    const tocando = this.culto?.repertorio[this.musica]?.musicaId;
    this.culto = culto;
    if (!mesmo) { this.musica = 0; this.parte = 0; this.geral = true; this.pararContagem(); this.acender(); return; }
    const onde = culto.repertorio.findIndex((m) => m.musicaId === tocando);
    this.musica = Math.max(0, onde >= 0 ? onde : Math.min(this.musica, culto.repertorio.length - 1));
    if (onde < 0) { this.parte = 0; this.pararContagem(); }
    const m = culto.repertorio[this.musica];
    this.parte = m ? Math.min(this.parte, mapaDe(m).length - 1) : 0;
    if (JSON.stringify(this.cena()) !== antes) this.acender();
  }

  /** O cadastro mudou com o programa ligado: a parte continua a mesma, com as luzes de agora. */
  trocar(aparelhos: Aparelho[]) { this.aparelhos = aparelhos; this.acender(); }

  comecar() { this.acender(); }

  /** Chamado o tempo todo com o plano da banda e a hora do servidor. Só mexe na luz quando a parte muda. */
  seguir(a: Andamento | null, agora: number) {
    const l = a && ondeEsta(a, agora);
    if (!a || !l || l.fase === 'fim') { this.banda = null; this.grade = null; return; }
    if (this.banda?.musica !== a.musica) this.banda = { musica: a.musica, titulo: a.titulo, naMao: false, posicao: '' };
    const b = this.banda;
    if (!this.segueBanda || b.naMao || l.fase === 'contagem') return;
    const musica = this.culto?.repertorio.findIndex((r) => r.ordem === a.musica) ?? -1;
    const m = this.culto?.repertorio[musica];
    const parte = m ? parteNoMapa(mapaDe(m), a, l.parte) : null;
    // A posição da banda, e não a da luz: parte que o mapa daqui não conhece deixa a luz como está.
    const posicao = `${musica}.${l.parte}`;
    if (posicao === b.posicao) return;
    b.posicao = posicao;
    if (parte === null || (!this.geral && this.musica === musica && this.parte === parte)) return;
    this.pararContagem();
    Object.assign(this, { musica, parte, geral: false, passouSozinhaEm: 0, grade: Date.now() - (agora - l.comeco) });
    this.acender();
  }

  seguirBanda(ligar: boolean) {
    this.segueBanda = ligar;
    if (this.banda) Object.assign(this.banda, { naMao: false, posicao: '' });
  }

  private pegarNaMao() { if (this.banda) this.banda.naMao = true; this.grade = null; }

  proxima() {
    this.pegarNaMao();
    const m = this.culto?.repertorio[this.musica];
    if (!m) return;
    const acerto = this.automatico && !this.geral && Date.now() - this.passouSozinhaEm < ACERTO_MS;
    this.passouSozinhaEm = 0;
    if (acerto) { this.contar(Date.now()); return; }
    // Saindo da luz geral, volta para a parte em que estava.
    if (this.geral) this.geral = false;
    else if (this.parte < mapaDe(m).length - 1) this.parte += 1;
    else if (this.musica < this.culto!.repertorio.length - 1) { this.musica += 1; this.parte = 0; }
    else this.geral = true;
    this.acender();
    this.contar(Date.now());
  }

  anterior() {
    this.pegarNaMao();
    if (!this.culto?.repertorio.length) return;
    this.passouSozinhaEm = 0;
    if (this.geral) this.geral = false;
    else if (this.parte > 0) this.parte -= 1;
    else if (this.musica > 0) { this.musica -= 1; this.parte = mapaDe(this.culto.repertorio[this.musica]!).length - 1; }
    this.acender();
    this.contar(Date.now());
  }

  ir(musica: number, parte: number): boolean {
    const m = this.culto?.repertorio[musica];
    if (!m || !mapaDe(m)[parte]) return false;
    this.pegarNaMao();
    Object.assign(this, { musica, parte, geral: false, passouSozinhaEm: 0 });
    this.acender();
    this.contar(Date.now());
    return true;
  }

  luzGeral() { this.pegarNaMao(); this.geral = true; this.pararContagem(); this.acender(); }

  /** Ligado no meio de uma parte, só começa a contar no próximo toque: o programa não ouve a música. */
  andarSozinha(ligar: boolean) {
    this.automatico = ligar;
    if (!ligar) this.pararContagem();
  }

  parar() { this.pararMovimento(); this.pararIdentificacao(); this.pararContagem(); }

  /** Acende só um ponto, ou de `ponto` até `ate`, sem piscar, para a pessoa achar a luz na foto. Trocar de parte volta ao normal. */
  identificar(aparelho: Aparelho, ponto: number, cor = '#FFFFFF', ate = ponto) {
    this.pararMovimento();
    this.pararIdentificacao();
    for (const a of this.aparelhos) {
      a.aplicar({ cores: a.pontos.map((_, i) => (a === aparelho && i >= ponto && i <= ate ? cor : '#000000')), aneis: a.pontos.map(() => 0), intensidade: 100 }, 200);
    }
    this.identificando = setTimeout(() => this.acender(), IDENTIFICAR_MS);
  }

  /** Refaz a luz da vez: a posição de alguma luz mudou ou a marcação acabou. */
  refazer() { this.acender(); }

  estado() {
    const m = this.culto?.repertorio[this.musica];
    return {
      culto: this.culto && { id: this.culto.id, data: this.culto.data },
      musicas: (this.culto?.repertorio ?? []).map((x) => ({
        titulo: x.titulo, tom: x.tom, bpm: x.versao?.bpm ?? null, partes: mapaDe(x).map((p) => ({ nome: p.parte, vezes: p.vezes, cena: cenaDaParte(p, x.versao?.bpm ?? null) })),
      })),
      musica: this.musica, parte: this.parte, geral: this.geral || !m, cena: this.cena(),
      banda: { ligada: this.segueBanda, tocando: this.banda?.titulo ?? null, naMao: !!this.banda?.naMao },
      automatico: this.automatico, espera: this.espera(), faltaMs: this.contagem && Math.max(0, this.contagem.fim - Date.now()),
    };
  }

  private cena(): CenaLuz {
    const m = this.culto?.repertorio[this.musica];
    return this.geral || !m ? LUZ_GERAL : cenaDaParte(mapaDe(m)[this.parte]!, m.versao?.bpm ?? null);
  }

  /** O que a pessoa precisa fazer quando o automático está ligado, mas não está contando. */
  private espera(): 'toque' | 'sem_tempo' | 'ultima' | null {
    if (!this.automatico || this.contagem) return null;
    const m = this.culto?.repertorio[this.musica];
    if (!m || this.geral) return 'toque';
    if (this.parte === mapaDe(m).length - 1) return 'ultima';
    return this.duracao(m) === null ? 'sem_tempo' : 'toque';
  }

  private duracao(m: ItemRepertorio) {
    return msDaParte(mapaDe(m)[this.parte]!, m.versao?.bpm ?? null, m.versao?.compasso ?? null);
  }

  private pararContagem() { if (this.contagem) clearTimeout(this.contagem.relogio); this.contagem = null; }

  /** Conta a parte a partir da hora em que ela começou. A última fica acesa: quem começa a próxima música é sempre a pessoa. */
  private contar(inicio: number) {
    this.pararContagem();
    const m = this.culto?.repertorio[this.musica];
    if (!this.automatico || this.geral || !m || this.parte >= mapaDe(m).length - 1) return;
    const dura = this.duracao(m);
    if (dura === null) return;
    const fim = inicio + dura;
    this.contagem = { fim, relogio: setTimeout(() => {
      this.contagem = null;
      const atual = this.culto?.repertorio[this.musica];
      if (Date.now() - fim > TRAVOU_MS || !atual || this.parte >= mapaDe(atual).length - 1) return;
      this.parte += 1;
      this.passouSozinhaEm = Date.now();
      this.acender();
      // Da hora marcada, e não de agora, para o atraso não crescer de parte em parte.
      this.contar(fim);
    }, fim - Date.now()) };
  }

  private pararMovimento() { this.relogios.forEach((r) => clearTimeout(r)); this.relogios.clear(); }

  private pararIdentificacao() { if (this.identificando) clearTimeout(this.identificando); this.identificando = null; }

  private acender() {
    this.pararMovimento();
    this.pararIdentificacao();
    const cena = this.cena();
    const troca = cena.transicaoSegundos * 1000;
    // As cores e os anéis saem do palco inteiro, e não de cada aparelho: a fita e o refletor do mesmo lado combinam.
    const pontos = this.aparelhos.flatMap((a) => a.pontos);
    const cores = coresNoPalco(cena, pontos);
    const aneis = aneisNoPalco(pontos);
    const pulso = msDoPulso(this.culto?.repertorio[this.musica]?.versao?.bpm ?? null);
    const andando = cena.movimento !== 'parado' && cena.intensidade > 0;
    const varrer = andando ? Math.max(VARRER_MS, pulso * 8) : undefined;
    let de = 0;
    for (const a of this.aparelhos) {
      const ate = de + a.pontos.length;
      a.aplicar({ cores: cores.slice(de, ate), aneis: aneis.slice(de, ate), intensidade: cena.intensidade, varrer }, troca);
      de = ate;
    }
    if (!andando) return;
    const comeco = this.noTempo(Date.now() + Math.max(troca, 100), pulso);
    // Respirar vai do centro para as pontas; pulsar é o palco todo junto, no tempo.
    if (cena.movimento === 'respirar') for (const anel of new Set(aneis)) this.mover(cena, pulso, comeco + (anel * pulso * 2) / ANEIS, true, anel);
    else this.mover(cena, pulso, comeco, true);
  }

  /** O primeiro tempo da música a partir de `hora`. Sem a banda, qualquer hora serve. */
  private noTempo(hora: number, pulso: number) {
    return this.grade === null ? hora : this.grade + Math.ceil((hora - this.grade) / pulso) * pulso;
  }

  /** Desce e sobe o brilho, sempre pela hora marcada para não atrasar aos poucos. */
  private mover(cena: CenaLuz, pulso: number, quando: number, descer: boolean, anel?: number) {
    const pulsar = cena.movimento === 'pulsar';
    const dura = pulsar ? pulso * (descer ? 0.8 : 0.2) : pulso * 2;
    this.relogios.set(anel ?? 0, setTimeout(() => {
      const alvo = descer ? cena.intensidade * (pulsar ? 0.45 : 0.55) : cena.intensidade;
      for (const a of this.aparelhos) a.brilhar(alvo, dura, anel);
      // Computador que dormiu ou travou: recomeça de agora em vez de soltar os pulsos atrasados.
      this.mover(cena, pulso, Math.max(quando + dura, Date.now() + dura / 2), !descer, anel);
    }, Math.max(0, quando - Date.now())));
  }
}
