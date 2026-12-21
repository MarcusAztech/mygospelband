import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import type { TelaTelao } from './telao';

interface Alvo { token: string | null; igrejaId: string | undefined; cultoId: string | undefined }
const esperar = (ms: number, sinal: AbortSignal) => new Promise<void>((r) => {
  const t = setTimeout(r, ms);
  sinal.addEventListener('abort', () => { clearTimeout(t); r(); });
});

/**
 * Celular → projetor. Um envio por vez, sempre com a tela mais nova: quem toca rápido
 * não vê a letra andar para trás. Devolve verdadeiro quando o último envio falhou.
 */
export function useComandoRemoto({ token, igrejaId, cultoId }: Alvo, ligado: boolean, tela: TelaTelao | null): boolean {
  const [falhou, setFalhou] = useState(false);
  const nova = useRef<{ tela: TelaTelao | null } | null>(null);
  const acordar = useRef<() => void>(() => undefined);
  useEffect(() => { nova.current = { tela }; acordar.current(); }, [tela]);
  useEffect(() => {
    if (!ligado || !token || !igrejaId || !cultoId) return;
    const fim = new AbortController();
    nova.current ??= { tela };
    const rodar = async () => {
      while (!fim.signal.aborted) {
        const envio = nova.current;
        nova.current = null;
        if (!envio) { await new Promise<void>((r) => { acordar.current = r; }); continue; }
        try {
          await api.comandarTelao(token, igrejaId, cultoId, { ativo: true, tela: envio.tela });
          if (!fim.signal.aborted) setFalhou(false);
        } catch {
          if (fim.signal.aborted) break;
          setFalhou(true);
          nova.current ??= envio;
          await esperar(1000, fim.signal);
        }
      }
      // Saiu do controle: o projetor volta a obedecer só ao computador.
      await api.comandarTelao(token, igrejaId, cultoId, { ativo: false, tela: null }).catch(() => undefined);
    };
    void rodar();
    return () => { fim.abort(); acordar.current(); setFalhou(false); };
    // A tela entra pelo efeito de cima; aqui só o liga e desliga.
  }, [ligado, token, igrejaId, cultoId]);
  return falhou;
}

export type Sinal = 'parado' | 'no ar' | 'sem internet';

/** Projetor e banda: fica perguntando pela próxima tela. Sem internet, mantém a última e tenta de novo. Devolve se há alguém comandando. */
export function useTelaRemota({ token, igrejaId, cultoId }: Alvo, aoReceber: (tela: TelaTelao | null) => void): Sinal {
  const [sinal, setSinal] = useState<Sinal>('parado');
  const receber = useRef(aoReceber);
  useEffect(() => { receber.current = aoReceber; });
  useEffect(() => {
    if (!token || !igrejaId || !cultoId) return;
    const fim = new AbortController();
    const rodar = async () => {
      let vista: string | undefined;
      while (!fim.signal.aborted) {
        try {
          const e = await api.verTelao(token, igrejaId, cultoId, vista, fim.signal);
          if (e.versao !== vista && e.ativo && !fim.signal.aborted) receber.current(e.tela);
          vista = e.versao;
          if (!fim.signal.aborted) setSinal(e.ativo ? 'no ar' : 'parado');
        } catch {
          if (!fim.signal.aborted) setSinal('sem internet');
          // Sem `vista`, a próxima resposta vem na hora: a volta da internet aparece logo.
          vista = undefined;
          await esperar(2000, fim.signal);
        }
      }
    };
    void rodar();
    return () => fim.abort();
  }, [token, igrejaId, cultoId]);
  return sinal;
}
