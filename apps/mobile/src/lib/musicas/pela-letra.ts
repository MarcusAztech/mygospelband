import { chaveDaLetra, MINIMO_TRECHO_LETRA, type Musica } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';

export interface PelaLetra { musica: Musica; trecho: string }
const PAUSA_MS = 400;
const NENHUMA: PelaLetra[] = [];

/** Músicas cuja letra guardada pela igreja tem o que a pessoa digitou. Pergunta ao servidor quando ela para de digitar. */
export function usePelaLetra({ igrejaId, token, busca, musicas }: { igrejaId: string | null; token: string | null; busca: string; musicas: Musica[] }) {
  const trecho = chaveDaLetra(busca).slice(0, 200);
  const [parado, setParado] = useState('');
  useEffect(() => {
    const espera = setTimeout(() => setParado(trecho), PAUSA_MS);
    return () => clearTimeout(espera);
  }, [trecho]);
  const vale = !!igrejaId && !!token && trecho.length >= MINIMO_TRECHO_LETRA;
  const consulta = useQuery({
    queryKey: ['pela-letra', igrejaId, parado],
    queryFn: () => api.acharPelaLetra(token!, igrejaId!, parado),
    enabled: vale && parado === trecho,
  });
  const achadas = useMemo(() => {
    if (!vale || parado !== trecho || !consulta.data) return NENHUMA;
    const porId = new Map(musicas.map((m) => [m.id, m]));
    return consulta.data.itens.flatMap(({ musicaId, trecho: t }) => { const musica = porId.get(musicaId); return musica ? [{ musica, trecho: t }] : []; });
  }, [vale, parado, trecho, consulta.data, musicas]);
  return { achadas, procurando: vale && (parado !== trecho || consulta.isLoading) };
}
