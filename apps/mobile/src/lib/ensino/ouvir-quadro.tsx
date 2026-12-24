import { tr } from '@/lib/idioma';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Botao } from '../campos';
import { Aviso } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { atrasoDoSom } from './atraso-do-som';
import { type Momento, momentosDe, paraTocar, type Quadro } from './aula-no-instrumento';
import { ANTES_DA_BATIDA, tocarBatida } from './tocar-batida';

/** Para acompanhar com o instrumento na mão. */
const VOLTAS = 8;

/** Toca um quadro e diz, a cada instante, o que acende. */
export function useOuvirQuadro(quadro: Quadro | undefined) {
  const [soou, setSoou] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [repetir, setRepetir] = useState(false);
  const [agora, setAgora] = useState<Momento | null>(null);
  const [semSom, setSemSom] = useState(false);
  const calar = useRef<(() => void) | null>(null);
  const luzes = useRef<ReturnType<typeof setTimeout>[]>([]);
  const parar = useCallback(() => { calar.current?.(); calar.current = null; luzes.current.forEach(clearTimeout); setAgora(null); setTocando(false); }, []);
  // Quem sai da tela não leva o som junto.
  useEffect(() => () => { calar.current?.(); luzes.current.forEach(clearTimeout); }, []);
  const ouvir = (devagar: boolean) => {
    if (!quadro) return;
    const { sons, momentos } = paraTocar(quadro, devagar, repetir ? VOLTAS : 1);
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
  return { agora, soou, tocando, semSom, repetir, setRepetir, ouvir, parar, recomecar };
}

export function BotoesDeOuvir({ quadro, titulo = tr('Ouvir como soa'), som: { tocando, semSom, repetir, setRepetir, ouvir, parar } }: { quadro: Quadro; titulo?: string; som: ReturnType<typeof useOuvirQuadro> }) {
  // O acorde soa todo junto: devagar ou repetido não mostraria nada a mais.
  const anda = momentosDe(quadro).length > 1;
  return (
    <>
      <Botao secundario titulo={tocando ? tr('Parar') : titulo} onPress={tocando ? parar : () => ouvir(false)} />
      {!tocando && anda && <Botao secundario titulo={tr('Ouvir devagar')} onPress={() => ouvir(true)} />}
      {!tocando && anda && <Pilulas valor={repetir ? 'varias' : 'uma'} aoEscolher={(v) => setRepetir(v === 'varias')} opcoes={[{ valor: 'uma', rotulo: tr('Uma vez') }, { valor: 'varias', rotulo: tr('{0} vezes seguidas', VOLTAS) }]} />}
      {semSom && <Aviso>{tr('Este aparelho não conseguiu tocar o som.')}</Aviso>}
    </>
  );
}
