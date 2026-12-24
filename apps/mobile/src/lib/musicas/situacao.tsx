import { tr } from '@/lib/idioma';
import type { Musica, SituacaoMusica } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { Aviso } from './campos-musica';
import { nossa } from './dados';

const TEXTO: Record<SituacaoMusica | 'tocando', string> = {
  tocando: tr('No repertório da igreja.'),
  aprendendo: tr('A banda está aprendendo. Não entra em "Sugerir as músicas".'),
  guardada: tr('Guardada: a igreja não toca mais. Sai das listas e das sugestões, mas a busca acha e o histórico fica.'),
};

/** Onde a música está na igreja. A liderança muda; os outros só leem quando há algo a dizer. */
export function SituacaoDaMusica({ musica: m, token, igrejaId, lider }: { musica: Musica; token: string; igrejaId: string; lider: boolean }) {
  const cliente = useQueryClient();
  const mudar = useMutation({
    mutationFn: (s: SituacaoMusica | null) => api.definirSituacao(token, igrejaId, m.id, s),
    onSuccess: (nova) => {
      cliente.setQueryData(['musica', igrejaId, m.id], nova);
      void cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] });
    },
  });
  // Música do catálogo público que a igreja nunca usou não tem o que marcar.
  if (!m.situacao && !nossa(m) && !m.uso?.ultimaVez && !m.uso?.proximaVez) return null;
  const agora = m.situacao ?? 'tocando';
  if (!lider) return m.situacao ? <Texto suave>{TEXTO[agora]}</Texto> : null;
  return (
    <>
      <Pilulas opcoes={[{ valor: 'tocando' as const, rotulo: tr('Tocando') }, { valor: 'aprendendo' as const, rotulo: tr('Aprendendo') }, { valor: 'guardada' as const, rotulo: tr('Guardada') }]}
        valor={agora} aoEscolher={(s) => { if (s !== agora && !mudar.isPending) mudar.mutate(s === 'tocando' ? null : s); }} />
      <Texto suave>{TEXTO[agora]}</Texto>
      {mudar.isError && <Aviso>{mudar.error.message}</Aviso>}
    </>
  );
}
