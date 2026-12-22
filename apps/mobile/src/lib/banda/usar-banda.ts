import { ondeEsta, type Andamento, type EstadoBanda, type Lugar } from '@mgb/contratos';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ErroApi } from '../api';
import { medir, Relogio } from './relogio';

/** Relógio que nunca volta: o do aparelho pode ser acertado no meio da música. */
const BASE = Date.now() - performance.now();
const local = () => BASE + performance.now();
/** Hora de performance.now() em que cai uma hora do servidor. */
export const emPerformance = (relogio: Relogio, servidor: number) => relogio.noAparelho(servidor) - BASE;

/** Tocando só neste aparelho, não há relógio de ninguém para seguir. */
export const relogioSolo = new Relogio(local, 0);
/** Um para o app todo: quem troca de tela não mede tudo de novo. */
export const relogioDaBanda = new Relogio(local, 0);

const esperar = (ms: number, sinal: AbortSignal) => new Promise<void>((r) => {
  if (sinal.aborted) { r(); return; }
  const t = setTimeout(r, ms);
  sinal.addEventListener('abort', () => { clearTimeout(t); r(); }, { once: true });
});

/** Mantém o relógio da banda certo. Devolve o maior erro possível em ms, ou nulo enquanto não mediu. */
function useRelogioCerto(ligado: boolean): number | null {
  const [erro, setErro] = useState(() => relogioDaBanda.erro());
  useEffect(() => {
    if (!ligado) return;
    const fim = new AbortController();
    const medirVarias = async (vezes: number) => {
      for (let i = 0; i < vezes && !fim.signal.aborted; i += 1) {
        const antes = local();
        const { agora } = await api.hora(fim.signal);
        relogioDaBanda.guardar(medir(antes, agora, local()));
        await esperar(60, fim.signal);
      }
      if (!fim.signal.aborted) setErro(relogioDaBanda.erro());
    };
    let medindo = false;
    const rodada = async (vezes: number) => {
      if (medindo) return;
      medindo = true;
      try { await medirVarias(vezes); } catch { /* sem internet: segue com a última conta */ } finally { medindo = false; }
    };
    const rodar = async () => {
      await rodada(8);
      while (!fim.signal.aborted) { await esperar(relogioDaBanda.erro() === null ? 2000 : 20_000, fim.signal); await rodada(3); }
    };
    void rodar();
    const acordou = () => { if (document.visibilityState === 'visible') { relogioDaBanda.esquecer(); void rodada(5); } };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', acordou);
    return () => { fim.abort(); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', acordou); };
  }, [ligado]);
  return erro;
}

const VAZIO: EstadoBanda = { versao: '0', andamento: null, por: null };

/**
 * O andamento da banda, igual em todos os aparelhos do culto. Quem comanda vê a mudança na hora e ela segue para os
 * outros. Sem internet, cada um continua contando sozinho no plano que já tem.
 */
export function useBanda({ token, igrejaId, cultoId, eu }: {
  token: string | null; igrejaId: string | undefined; cultoId: string | undefined; eu?: EstadoBanda['por'];
}, ligado = true) {
  const pronto = ligado && !!token && !!igrejaId && !!cultoId;
  const erro = useRelogioCerto(pronto);
  const [estado, setEstado] = useState(VAZIO);
  const [semInternet, setSemInternet] = useState(false);
  const [recusa, setRecusa] = useState<string | null>(null);
  const atual = useRef(VAZIO);
  const fila = useRef<{ andamento: Andamento | null } | null>(null);
  const enviando = useRef(false);
  /** O que chegou enquanto um comando meu ainda ia. */
  const guardado = useRef<EstadoBanda | null>(null);
  const minhaVersao = useRef(-1);
  const vivo = useRef<AbortController | null>(null);

  const mostrar = (e: EstadoBanda) => { atual.current = e; setEstado(e); };

  const enviar = useCallback(async () => {
    const sinal = vivo.current?.signal;
    if (enviando.current || !sinal || !token || !igrejaId || !cultoId) return;
    enviando.current = true;
    while (fila.current && !sinal.aborted) {
      const envio = fila.current;
      fila.current = null;
      try {
        const r = await api.comandarBanda(token, igrejaId, cultoId, envio);
        minhaVersao.current = Number(r.versao);
        if (sinal.aborted) break;
        setSemInternet(false);
        if (!fila.current) mostrar(r);
      } catch (e) {
        if (sinal.aborted) break;
        // O servidor recusou: insistir não adianta.
        if (e instanceof ErroApi && e.status < 500 && e.status !== 429) { setRecusa(e.message); continue; }
        setSemInternet(true);
        fila.current ??= envio;
        await esperar(1000, sinal);
      }
    }
    enviando.current = false;
    const chegou = guardado.current;
    guardado.current = null;
    if (chegou && !sinal.aborted) receber.current(chegou);
  }, [token, igrejaId, cultoId]);

  const receber = useRef<(e: EstadoBanda) => void>(() => undefined);
  receber.current = (e) => {
    if (fila.current || enviando.current) { guardado.current = e; return; }
    const { andamento, versao } = atual.current;
    if (e.versao === '0') {
      // O servidor reiniciou no meio da música: ninguém para, e quem comandava conta de novo onde a banda está.
      if (andamento && Number(versao) === minhaVersao.current && ondeEsta(andamento, relogioDaBanda.agora()).fase !== 'fim') {
        fila.current = { andamento };
        void enviar();
      }
      return;
    }
    if (Number(e.versao) > minhaVersao.current) mostrar(e);
  };

  useEffect(() => {
    if (!pronto) return;
    const fim = new AbortController();
    vivo.current = fim;
    const rodar = async () => {
      let vista: string | undefined;
      while (!fim.signal.aborted) {
        try {
          const e = await api.verBanda(token, igrejaId, cultoId, vista, fim.signal);
          if (fim.signal.aborted) return;
          setSemInternet(false);
          if (e.versao !== vista) receber.current(e);
          vista = e.versao;
        } catch {
          if (!fim.signal.aborted) setSemInternet(true);
          vista = undefined;
          await esperar(2000, fim.signal);
        }
      }
    };
    void rodar();
    return () => { fim.abort(); fila.current = null; mostrar(VAZIO); minhaVersao.current = -1; };
  }, [pronto, token, igrejaId, cultoId]);

  const comandar = (andamento: Andamento | null) => {
    fila.current = { andamento };
    setRecusa(null);
    mostrar({ versao: atual.current.versao, andamento, por: eu ?? null });
    void enviar();
  };
  return { andamento: estado.andamento, por: estado.por, semInternet, recusa, erro, comandar };
}

/** Onde a música está agora. A tela só muda quando muda o tempo, o compasso ou a parte. */
export function useLugar(andamento: Andamento | null, relogio: Relogio): Lugar | null {
  const [visto, setVisto] = useState<{ de: Andamento; lugar: Lugar } | null>(null);
  useEffect(() => {
    if (!andamento) return;
    let ultimo = '';
    let quadro = 0;
    const passo = () => {
      const l = ondeEsta(andamento, relogio.agora());
      const marca = l.fase === 'fim' ? 'fim' : l.fase === 'contagem' ? `c${l.faltam}` : `${l.parte}.${l.compasso}.${l.pulso}.${l.depois}.${l.compassos}.${l.comeco}`;
      if (marca !== ultimo) { ultimo = marca; setVisto({ de: andamento, lugar: l }); }
      quadro = requestAnimationFrame(passo);
    };
    passo();
    return () => cancelAnimationFrame(quadro);
  }, [andamento, relogio]);
  if (!andamento) return null;
  // Plano que acabou de chegar: o lugar guardado ainda é do anterior.
  return visto?.de === andamento ? visto.lugar : ondeEsta(andamento, relogio.agora());
}
