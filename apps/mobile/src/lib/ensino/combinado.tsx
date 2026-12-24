import { tr } from '@/lib/idioma';
import type { VersaoMusica } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '@/lib/api';
import { Texto } from '@/lib/componentes';
import { Acao } from '@/lib/musicas/campos-musica';
import { batidasDaMusica, fraseDoCombinado } from './batidas';

export const chaveDoCombinado = (igrejaId: string | undefined, musicaId: string | undefined) => ['batidas-combinadas', igrejaId, musicaId];

/** A batida de cada instrumento que a liderança combinou para a música. Não ocupa a tela quando não há nada combinado. */
export function CombinadoDaMusica({ igrejaId, musicaId, token }: { igrejaId: string; musicaId: string; token: string }) {
  const lista = useQuery({ queryKey: chaveDoCombinado(igrejaId, musicaId), queryFn: () => api.batidasCombinadas(token, igrejaId, musicaId) });
  const frase = fraseDoCombinado(lista.data?.itens ?? []);
  return frase && <Texto forte>{frase}</Texto>;
}

/** Leva a liderança à biblioteca de batidas, já no compasso e no andamento da versão que a igreja toca. */
export function CombinarBatidas({ igrejaId, musicaId, titulo, versao }: {
  igrejaId: string; musicaId: string; titulo: string; versao: Pick<VersaoMusica, 'bpm' | 'compasso'> | null;
}) {
  const router = useRouter();
  const pedido = versao && batidasDaMusica({ musicaId, titulo, instrumento: 'bateria', compasso: versao.compasso, bpm: versao.bpm });
  return pedido && <Acao titulo={tr('Combinar as batidas com a banda')} aoTocar={() => router.push({ pathname: '/batidas', params: { ...pedido, igrejaId } })} />;
}
