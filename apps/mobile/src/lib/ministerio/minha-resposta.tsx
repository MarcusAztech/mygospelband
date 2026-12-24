import { tr } from '@/lib/idioma';
import type { Culto } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { minhasProximas } from '../minhas-escalas';
import { espaco } from '../tema';
import { PedirTroca } from './trocas';

/** Na página do encontro (onde os links do e-mail e do grupo caem): quem está escalado responde ali mesmo. */
export function MinhaResposta({ culto, usuarioId, igrejaId, token }: { culto: Culto; usuarioId: string; igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const responder = useMutation({
    mutationFn: async (confirmacao: 'confirmado' | 'recusado') => {
      for (const e of minha!.minhas) await api.confirmarEscala(token, igrejaId, e.id, confirmacao);
    },
    onSettled: () => cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
  });
  const minha = minhasProximas([culto], usuarioId, new Date())[0];
  if (!minha) return null;
  const funcoes = minha.minhas.map((e) => `${tr(e.funcao)}${e.tom ? tr(' (tom {0})', e.tom) : ''}`).join(tr(' e '));
  return (
    <Cartao titulo={tr('Sua escala')}>
      <Texto forte>{tr('Você: {0}', funcoes)}</Texto>
      {minha.situacao === 'confirmado' && <Texto suave>{tr('✓ Presença confirmada.')}</Texto>}
      {minha.situacao === 'recusado' && <Texto suave>{tr('Você avisou que não pode. A liderança já foi avisada.')}</Texto>}
      {minha.situacao === 'pendente' && !minha.minhas.some((e) => e.troca) && (
        <View style={{ flexDirection: 'row', gap: espaco.p }}>
          <View style={{ flex: 1 }}><Botao titulo={tr('Vou tocar')} onPress={() => responder.mutate('confirmado')} carregando={responder.isPending && responder.variables === 'confirmado'} /></View>
          <View style={{ flex: 1 }}><Botao secundario titulo={tr('Não posso')} onPress={() => responder.mutate('recusado')} carregando={responder.isPending && responder.variables === 'recusado'} /></View>
        </View>
      )}
      {minha.situacao !== 'recusado' && <PedirTroca minhas={minha.minhas} igrejaId={igrejaId} token={token} />}
      {responder.isError && <Texto>{responder.error.message}</Texto>}
    </Cartao>
  );
}
