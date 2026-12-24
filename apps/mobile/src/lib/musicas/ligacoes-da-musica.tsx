import { tr } from '@/lib/idioma';
import type { Musica } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '@/lib/api';
import { Cartao } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { nomeDoEvento } from '@/lib/evento';
import { encontrosDaMusica, faltaQuanto } from '@/lib/movimento/caminho-dados';
import { Ligacoes, type Ligacao } from '@/lib/movimento/ligacoes';
import { versaoPrincipal } from './dados';

/** Da música para o resto do app: os encontros em que ela entra, o treino e a banda de apoio. */
export function LigacoesDaMusica({ musica, igrejaId, token }: { musica: Musica; igrejaId: string; token: string }) {
  const router = useRouter();
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token, igrejaId) });
  if (cultos.isPending) return null;
  const agora = new Date();
  const encontros = encontrosDaMusica(cultos.data?.itens ?? [], musica.id, agora);
  const cultoId = encontros[0]?.id;
  const params = { id: musica.id, igrejaId, ...(cultoId ? { cultoId } : {}) };
  const itens: Ligacao[] = encontros.slice(0, 2).map((c) => {
    const canta = c.repertorio.find((r) => r.musicaId === musica.id)?.canta;
    return {
      chave: c.id, funcao: canta ? 'voz' : 'música', titulo: `${nomeDoEvento(c)} · ${faltaQuanto(c.data, agora)}`,
      detalhe: [dataBonita(c.data), canta && tr('{0} canta', canta.nome.split(' ')[0])].filter(Boolean).join(' · '),
      abrir: () => router.push({ pathname: '/culto/[id]', params: { id: c.id, igrejaId } }),
    };
  });
  // Sem uma versão da igreja não há acordes nem andamento para treinar.
  if (versaoPrincipal(musica)?.daIgreja) {
    itens.push({ chave: 'treino', funcao: 'teclado', titulo: tr('Treinar esta música'), detalhe: tr('Exercícios e aulas que ela pede'), abrir: () => router.push({ pathname: '/treino/[id]', params }) });
    itens.push({ chave: 'banda', funcao: 'bateria', titulo: tr('Tocar com a banda de apoio'), detalhe: tr('O app acompanha você'), abrir: () => router.push({ pathname: '/banda/[id]', params }) });
  }
  return itens.length ? <Cartao titulo={tr('Onde ela aparece')}><Ligacoes itens={itens} /></Cartao> : null;
}
