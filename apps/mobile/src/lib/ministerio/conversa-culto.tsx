import { tr } from '@/lib/idioma';
import type { Culto } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { mensagemParaConversa } from '../mensagem-culto';
import { espaco } from '../tema';

/** Manda o resumo do encontro (horário, escala, repertório) na conversa do ministério, sem sair do app. */
export function MandarNaConversa({ culto, titulo, igrejaId, token }: { culto: Culto; titulo?: string | null; igrejaId: string; token: string }) {
  const router = useRouter();
  const cliente = useQueryClient();
  const ministerioId = culto.ministerioId;
  const mandar = useMutation({
    mutationFn: () => api.mandarMensagem(token, igrejaId, ministerioId!, mensagemParaConversa(culto, titulo)),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['conversa', ministerioId] });
      void cliente.invalidateQueries({ queryKey: ['conversas', igrejaId] });
    },
  });
  if (!ministerioId) return null;
  const abrir = () => router.push({ pathname: '/conversa/[id]', params: { id: ministerioId, igrejaId } });
  if (mandar.isSuccess) {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p, alignItems: 'center' }}>
        <Texto>{tr('✓ Mandado na conversa do ministério.')}</Texto>
        <Botao secundario titulo={tr('Abrir a conversa')} onPress={abrir} />
      </View>
    );
  }
  return (
    <>
      <Botao secundario titulo={tr('Mandar na conversa do ministério')} onPress={() => mandar.mutate()} carregando={mandar.isPending} />
      {mandar.isError && <Texto>{mandar.error.message}</Texto>}
    </>
  );
}
