import { cenaDaParte, LUZ_GERAL, msDoPulso, type CenaLuz, type Culto, type ItemRepertorio } from '@mgb/contratos';

/** O que o motor precisa de um aparelho. A fita WLED é o primeiro; refletor DMX entra pela mesma porta. */
export interface Aparelho {
  aplicar(cena: CenaLuz, ms: number): void;
  brilhar(porcento: number, ms: number): void;
}

/** Sem mapa cadastrado, a música inteira usa a luz de um verso. */
const SEM_MAPA = [{ parte: 'Música', vezes: 1 }];
const mapaDe = (m: ItemRepertorio) => (m.versao?.mapa.length ? m.versao.mapa : SEM_MAPA);

/** Guarda em que música e parte o culto está e mantém a luz viva. */
export class Motor {
  private musica = 0;
  private parte = 0;
  private geral = true;
  private relogio: NodeJS.Timeout | null = null;

  constructor(private readonly aparelhos: Aparelho[], private culto: Culto | null = null) {}

  /** Troca o culto. O mesmo culto baixado de novo não tira ninguém do lugar. */
  usar(culto: Culto) {
    const antes = JSON.stringify(this.cena());
    const mesmo = culto.id === this.culto?.id;
    const tocando = this.culto?.repertorio[this.musica]?.musicaId;
    this.culto = culto;
    if (!mesmo) { this.musica = 0; this.parte = 0; this.geral = true; this.acender(); return; }
    const onde = culto.repertorio.findIndex((m) => m.musicaId === tocando);
    this.musica = Math.max(0, onde >= 0 ? onde : Math.min(this.musica, culto.repertorio.length - 1));
    if (onde < 0) this.parte = 0;
    const m = culto.repertorio[this.musica];
    this.parte = m ? Math.min(this.parte, mapaDe(m).length - 1) : 0;
    if (JSON.stringify(this.cena()) !== antes) this.acender();
  }

  comecar() { this.acender(); }

  proxima() {
    const m = this.culto?.repertorio[this.musica];
    if (!m) return;
    // Saindo da luz geral, volta para a parte em que estava.
    if (this.geral) this.geral = false;
    else if (this.parte < mapaDe(m).length - 1) this.parte += 1;
    else if (this.musica < this.culto!.repertorio.length - 1) { this.musica += 1; this.parte = 0; }
    else this.geral = true;
    this.acender();
  }

  anterior() {
    if (!this.culto?.repertorio.length) return;
    if (this.geral) this.geral = false;
    else if (this.parte > 0) this.parte -= 1;
    else if (this.musica > 0) { this.musica -= 1; this.parte = mapaDe(this.culto.repertorio[this.musica]!).length - 1; }
    this.acender();
  }

  ir(musica: number, parte: number): boolean {
    const m = this.culto?.repertorio[musica];
    if (!m || !mapaDe(m)[parte]) return false;
    Object.assign(this, { musica, parte, geral: false });
    this.acender();
    return true;
  }

  luzGeral() { this.geral = true; this.acender(); }

  parar() { if (this.relogio) clearTimeout(this.relogio); this.relogio = null; }

  estado() {
    const m = this.culto?.repertorio[this.musica];
    return {
      culto: this.culto && { id: this.culto.id, data: this.culto.data },
      musicas: (this.culto?.repertorio ?? []).map((x) => ({
        titulo: x.titulo, tom: x.tom, partes: mapaDe(x).map((p) => ({ nome: p.parte, vezes: p.vezes, cena: cenaDaParte(p, x.versao?.bpm ?? null) })),
      })),
      musica: this.musica, parte: this.parte, geral: this.geral || !m, cena: this.cena(),
    };
  }

  private cena(): CenaLuz {
    const m = this.culto?.repertorio[this.musica];
    return this.geral || !m ? LUZ_GERAL : cenaDaParte(mapaDe(m)[this.parte]!, m.versao?.bpm ?? null);
  }

  private acender() {
    this.parar();
    const cena = this.cena();
    const troca = cena.transicaoSegundos * 1000;
    for (const a of this.aparelhos) a.aplicar(cena, troca);
    if (cena.movimento !== 'parado' && cena.intensidade > 0) {
      const bpm = this.culto?.repertorio[this.musica]?.versao?.bpm ?? null;
      this.mover(cena, msDoPulso(bpm), Date.now() + Math.max(troca, 100), true);
    }
  }

  /** Desce e sobe o brilho, sempre pela hora marcada para não atrasar aos poucos. */
  private mover(cena: CenaLuz, pulso: number, quando: number, descer: boolean) {
    const pulsar = cena.movimento === 'pulsar';
    const dura = pulsar ? pulso * (descer ? 0.8 : 0.2) : pulso * 2;
    this.relogio = setTimeout(() => {
      const alvo = descer ? cena.intensidade * (pulsar ? 0.45 : 0.55) : cena.intensidade;
      for (const a of this.aparelhos) a.brilhar(alvo, dura);
      // Computador que dormiu ou travou: recomeça de agora em vez de soltar os pulsos atrasados.
      this.mover(cena, pulso, Math.max(quando + dura, Date.now() + dura / 2), !descer);
    }, Math.max(0, quando - Date.now()));
  }
}
