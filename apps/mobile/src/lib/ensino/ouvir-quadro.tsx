import { useCallback, useEffect, useRef, useState } from 'react';
import { Botao } from '../campos';
import { Aviso } from '../musicas/campos-musica';
import { atrasoDoSom } from './atraso-do-som';
import { type Momento, momentosDe, paraTocar, type Quadro } from './aula-no-instrumento';
import { ANTES_DA_BATIDA, tocarBatida } from './tocar-batida';

/** Toca um quadro e diz, a cada instante, o que acende. */
export function useOuvirQuadro(quadro: Quadro | undefined) {
  const [soou, setSoou] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [agora, setAgora] = useState<Momento | null>(null);
  const [semSom, setSemSom] = useState(false);
  const calar = useRef<(() => void) | null>(null);
  const luzes = useRef<ReturnType<typeof setTimeout>[]>([]);
  const parar = useCallback(() => { calar.current?.(); calar.current = null; luzes.current.forEach(clearTimeout); setAgora(null); setTocando(false); }, []);
  // Quem sai da tela não leva o som junto.
  useEffect(() => () => { calar.current?.(); luzes.current.forEach(clearTimeout); }, []);
  const ouvir = (devagar: boolean) => {
    if (!quadro) return;
    const { sons, momentos } = paraTocar(quadro, devagar);
    calar.current = tocarBatida(sons, parar);
    setSemSom(!calar.current);
    if (!calar.current) return;
    setTocando(true);
    const comeco = ANTES_DA_BATIDA * 1000 + atrasoDoSom();
    luzes.current = momentos.map((m) => setTimeout(() => setAgora(m), comeco + m.em * 1000));
    setSoou((n) => n + 1);
  };
  /** Outro quadro no lugar: nada soou ainda. */
  const recomecar = () => { parar(); setSoou(0); };
  return { agora, soou, tocando, semSom, ouvir, parar, recomecar };
}

export function BotoesDeOuvir({ quadro, titulo = 'Ouvir como soa', som: { tocando, semSom, ouvir, parar } }: { quadro: Quadro; titulo?: string; som: ReturnType<typeof useOuvirQuadro> }) {
  return (
    <>
      <Botao secundario titulo={tocando ? 'Parar' : titulo} onPress={tocando ? parar : () => ouvir(false)} />
      {/* O acorde soa todo junto: devagar não mostraria nada a mais. */}
      {!tocando && momentosDe(quadro).length > 1 && <Botao secundario titulo="Ouvir devagar" onPress={() => ouvir(true)} />}
      {semSom && <Aviso>Este aparelho não conseguiu tocar o som.</Aviso>}
    </>
  );
}
