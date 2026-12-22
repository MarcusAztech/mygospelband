import type { TermoDoDicionario } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { Texto } from '../componentes';
import { Acao, Aviso, Fila } from '../musicas/campos-musica';
import { passosParaTocar } from './dicionario';
import { tocarAcordes } from './som';

/** O conteúdo só muda quando o app muda: uma busca por visita basta. */
export const useDicionario = () => useQuery({ queryKey: ['dicionario'], queryFn: api.dicionario, staleTime: Infinity });

/** O que a palavra quer dizer, com um exemplo para ouvir quando ajuda. */
export function ExplicacaoDoTermo({ termo }: { termo: TermoDoDicionario }) {
  const [semSom, setSemSom] = useState(false);
  const parar = useRef<(() => void) | null>(null);
  useEffect(() => () => parar.current?.(), []);
  const { som } = termo;
  const ouvir = () => {
    parar.current?.();
    parar.current = tocarAcordes(passosParaTocar(som!.passos));
    setSemSom(!parar.current);
  };
  return (
    <>
      <Texto>{termo.texto}</Texto>
      {termo.outros.length > 0 && <Texto suave>{`Também se diz: ${termo.outros.join(', ')}.`}</Texto>}
      {som && <Fila><Acao titulo={`Ouvir: ${som.legenda}`} aoTocar={ouvir} /></Fila>}
      {semSom && <Aviso>Este aparelho não toca o som aqui. Abra o app no navegador para ouvir.</Aviso>}
    </>
  );
}
