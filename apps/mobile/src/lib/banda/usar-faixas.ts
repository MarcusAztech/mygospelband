import { tr } from '@/lib/idioma';
import type { Andamento } from '@mgb/contratos';
import { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from '../ensino/som';
import { decidirFaixa, ganhoDe, nomeDaFaixa, VOLUMES, type Corrida } from './faixas';
import { apagarFaixa, donoDe, guardaDisponivel, guardarComeco, guardarFaixa, lerComeco, listarFaixas, type FaixaGuardada } from './guarda-faixas';
import type { Relogio } from '@mgb/contratos';
import { RelogioDoSom, saidaDe } from './som-guia';
import { emPerformance } from './usar-banda';

export const FAIXAS_POR_MUSICA = 10;
const TAMANHO_MAXIMO = 150 * 1024 * 1024;
/** Mono e 32 kHz: cinco minutos ocupam uns 38 MB de memória por faixa, contra 115 MB do arquivo aberto inteiro. */
const HERTZ = 32_000;
/** Menor que a margem dos comandos: o que foi marcado não muda mais. */
const OLHAR_MS = 250;
const OLHAR_ESCONDIDA_MS = 1500;
/** Sobe e desce rápido para o corte não estalar. */
const RAMPA = 0.012;

async function abrirSom(arquivo: Blob): Promise<AudioBuffer> {
  // O contexto de um canal não mistura os lados sozinho ao abrir: a mistura é feita aqui.
  const cheio = await new OfflineAudioContext(1, 1, HERTZ).decodeAudioData(await arquivo.arrayBuffer());
  if (cheio.numberOfChannels === 1) return cheio;
  const mono = new AudioBuffer({ length: cheio.length, numberOfChannels: 1, sampleRate: cheio.sampleRate });
  const saida = mono.getChannelData(0);
  for (let c = 0; c < cheio.numberOfChannels; c += 1) {
    const canal = cheio.getChannelData(c);
    for (let i = 0; i < saida.length; i += 1) saida[i]! += canal[i]! / cheio.numberOfChannels;
  }
  return mono;
}

export type Faixa = Omit<FaixaGuardada, 'arquivo' | 'dono'>;
const semArquivo = ({ id, nome, volume, muda }: FaixaGuardada): Faixa => ({ id, nome, volume, muda });

/** As faixas desta versão guardadas no aparelho, já abertas para tocar. */
export function useFaixas(usuarioId: string | undefined, versaoId: string | undefined) {
  const dono = usuarioId && versaoId && guardaDisponivel() ? donoDe(usuarioId, versaoId) : null;
  const [faixas, setFaixas] = useState<Faixa[]>([]);
  const [comeco, setComeco] = useState(0);
  const [abrindo, setAbrindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const sons = useRef(new Map<string, AudioBuffer>());
  const inteiras = useRef(new Map<string, FaixaGuardada>());
  const atual = useRef(dono);
  atual.current = dono;

  useEffect(() => {
    let fim = false;
    sons.current = new Map();
    inteiras.current = new Map();
    setFaixas([]);
    setComeco(0);
    setErro(null);
    setAbrindo(false);
    if (!dono) return;
    void (async () => {
      const [lista, ms] = await Promise.all([listarFaixas(dono), lerComeco(dono)]);
      if (fim) return;
      setComeco(ms);
      setAbrindo(lista.length > 0);
      // Uma por vez: abrir todas juntas estoura a memória do celular.
      for (const f of lista) {
        const som = await abrirSom(f.arquivo).catch(() => null);
        if (fim) return;
        inteiras.current.set(f.id, f);
        if (som) sons.current.set(f.id, som);
        else setErro(tr('Não consegui abrir "{0}". Apague e coloque de novo.', f.nome));
        setFaixas((v) => [...v, semArquivo(f)]);
      }
      setAbrindo(false);
    })().catch(() => { if (!fim) { setAbrindo(false); setErro(tr('Não consegui ler as faixas guardadas neste navegador.')); } });
    return () => { fim = true; };
  }, [dono]);

  const colocar = async (arquivos: File[]) => {
    if (!dono) return;
    setErro(null);
    setAbrindo(true);
    const problemas: string[] = [];
    for (const arquivo of arquivos) {
      if (atual.current !== dono) return;
      if (inteiras.current.size >= FAIXAS_POR_MUSICA) { problemas.push(tr('Cabem {0} faixas por música.', FAIXAS_POR_MUSICA)); break; }
      if (arquivo.size > TAMANHO_MAXIMO) { problemas.push(tr('"{0}" passa de 150 MB.', arquivo.name)); continue; }
      const som = await abrirSom(arquivo).catch(() => null);
      if (!som) { problemas.push(tr('Não consegui abrir "{0}" como áudio.', arquivo.name)); continue; }
      const f: FaixaGuardada = {
        id: `${String(Date.now()).padStart(14, '0')}-${Math.random().toString(36).slice(2, 10)}`, dono, nome: nomeDaFaixa(arquivo.name), volume: VOLUMES - 2, muda: false,
        arquivo: new Blob([arquivo], { type: arquivo.type }),
      };
      try { await guardarFaixa(f); } catch (e) { problemas.push((e as Error).message); break; }
      if (atual.current !== dono) return;
      inteiras.current.set(f.id, f);
      sons.current.set(f.id, som);
      setFaixas((v) => [...v, semArquivo(f)]);
    }
    setAbrindo(false);
    setErro(problemas.length ? problemas.join(' ') : null);
  };

  const mudar = (id: string, p: Partial<Pick<Faixa, 'volume' | 'muda'>>) => {
    const f = inteiras.current.get(id);
    if (!f) return;
    const nova = { ...f, ...p };
    inteiras.current.set(id, nova);
    setFaixas((v) => v.map((x) => (x.id === id ? semArquivo(nova) : x)));
    void guardarFaixa(nova).catch(() => undefined);
  };
  const apagar = async (id: string) => {
    try { await apagarFaixa(id); } catch { setErro(tr('Não consegui apagar a faixa.')); return; }
    inteiras.current.delete(id);
    sons.current.delete(id);
    setFaixas((v) => v.filter((x) => x.id !== id));
  };
  const acertarComeco = (ms: number) => {
    if (!dono) return;
    const novo = Math.max(0, Math.min(120_000, Math.round(ms)));
    setComeco(novo);
    void guardarComeco(dono, novo).catch(() => undefined);
  };
  const segundos = faixas.length && !abrindo ? Math.max(0, ...[...sons.current.values()].map((s) => s.duration)) : 0;
  return { disponivel: !!dono, faixas, comeco, abrindo, erro, sons, segundos, colocar, mudar, apagar, acertarComeco };
}

/** Toca as faixas no lugar certo do andamento. Volume e mudo valem na hora. */
export function useTocarFaixas(andamento: Andamento | null, relogio: Relogio, { ligado, faixas, sons, comeco, dividir, adianta }: {
  ligado: boolean; faixas: Faixa[]; sons: { current: Map<string, AudioBuffer> }; comeco: number;
  /** Faixas só no lado direito, com o guia no esquerdo. */
  dividir: boolean; adianta: number;
}) {
  const ganhos = useRef(new Map<string, GainNode>());
  const corrida = useRef<{ dados: Corrida; rampa: GainNode; fontes: AudioBufferSourceNode[] } | null>(null);
  const cortar = useCallback((quando: number) => {
    const c = corrida.current;
    corrida.current = null;
    if (!c) return;
    c.rampa.gain.cancelScheduledValues(Math.max(quando - RAMPA, 0));
    c.rampa.gain.setValueAtTime(1, Math.max(quando - RAMPA, 0));
    c.rampa.gain.linearRampToValueAtTime(0, quando);
    c.fontes.forEach((f) => f.stop(quando + 0.01));
  }, []);

  useEffect(() => {
    for (const f of faixas) {
      const ctx = ganhos.current.get(f.id)?.context;
      if (ctx) ganhos.current.get(f.id)!.gain.setTargetAtTime(f.muda ? 0 : ganhoDe(f.volume), ctx.currentTime, 0.02);
    }
  }, [faixas]);

  const quais = faixas.map((f) => f.id).join();
  const lista = useRef(faixas);
  lista.current = faixas;
  useEffect(() => {
    const ctx = ligado && andamento && quais ? audio() : null;
    if (!ctx || !andamento) { const c = corrida.current?.rampa.context; if (c) cortar(c.currentTime + RAMPA); return; }
    const som = new RelogioDoSom();
    const marcar = () => {
      if (ctx.state !== 'running') return;
      const agora = relogio.agora() + adianta;
      const olhar = document.hidden ? OLHAR_ESCONDIDA_MS : OLHAR_MS;
      const d = decidirFaixa(andamento, agora, olhar, comeco, corrida.current?.dados ?? null);
      if (d.fazer === 'nada') return;
      const noSom = (hora: number) => som.para(ctx, emPerformance(relogio, hora - adianta));
      if (d.fazer === 'parar') { cortar(Math.max(ctx.currentTime + RAMPA, noSom(d.em))); return; }
      const quer = noSom(d.corrida.em);
      const quando = Math.max(ctx.currentTime + 0.02, quer);
      // Chegou tarde (fone que atrasa muito): entra adiante no arquivo, e não atrasado.
      const ponto = d.corrida.pos / 1000 + (quando - quer);
      cortar(quando);
      const rampa = ctx.createGain();
      rampa.connect(saidaDe(ctx, dividir ? 'direita' : 'ambos'));
      rampa.gain.setValueAtTime(0, quando);
      rampa.gain.linearRampToValueAtTime(1, quando + RAMPA);
      const fontes = lista.current.flatMap((f) => {
        const buffer = sons.current.get(f.id);
        if (!buffer || ponto >= buffer.duration) return [];
        const ganho = ctx.createGain();
        ganho.gain.value = f.muda ? 0 : ganhoDe(f.volume);
        ganho.connect(rampa);
        ganhos.current.set(f.id, ganho);
        const fonte = ctx.createBufferSource();
        fonte.buffer = buffer;
        fonte.connect(ganho);
        fonte.start(quando, ponto);
        return [fonte];
      });
      corrida.current = { dados: d.corrida, rampa, fontes };
    };
    marcar();
    const t = setInterval(marcar, 40);
    return () => clearInterval(t);
  }, [andamento, relogio, ligado, quais, comeco, dividir, adianta, sons, cortar]);
  // Trocar de lado ou de faixas refaz o som; sair da tela cala.
  useEffect(() => () => { const c = corrida.current?.rampa.context; if (c) cortar(c.currentTime + RAMPA); }, [quais, dividir, cortar]);
}
