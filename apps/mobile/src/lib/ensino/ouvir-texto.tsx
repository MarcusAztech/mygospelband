import { IDIOMA, tr } from '@/lib/idioma';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ler, useTemVozDaExplicacao } from '../banda/voz-aparelho';
import { Botao } from '../campos';
import { paraFalar } from './para-falar';

/** Lê a explicação em voz alta, para quem está com as mãos no instrumento ou prefere ouvir. Sem voz no idioma do app, não aparece. */
export function OuvirTexto({ partes }: { partes: string[] }) {
  const temVoz = useTemVozDaExplicacao();
  const [falando, setFalando] = useState(false);
  const parar = useRef<(() => void) | null>(null);
  const calar = useCallback(() => { parar.current?.(); parar.current = null; setFalando(false); }, []);
  useEffect(() => () => parar.current?.(), []);
  if (!temVoz) return null;
  const comecar = () => {
    setFalando(true);
    parar.current = ler(IDIOMA === 'pt' ? partes.map(paraFalar) : partes, () => { parar.current = null; setFalando(false); });
  };
  return <Botao secundario titulo={falando ? tr('Parar de ler') : tr('Ouvir a explicação')} onPress={falando ? calar : comecar} />;
}
