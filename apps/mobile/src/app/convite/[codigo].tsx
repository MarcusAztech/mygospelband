import { tr } from '@/lib/idioma';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '@/lib/api';
import { Apresentacao } from '@/lib/apresentacao-cartao';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { TicoDiz } from '@/lib/tico';

/**
 * Link do convite (/convite/ABC123), mandado no grupo do ministério.
 * Sem login: manda entrar e volta para cá. Com login: um toque e a pessoa está na igreja.
 */
export default function ConvitePorLink() {
  const { codigo: bruto, ministerio } = useLocalSearchParams<{ codigo: string; ministerio?: string }>();
  const codigo = String(bruto ?? '').trim().toUpperCase();
  const router = useRouter();
  const cliente = useQueryClient();
  const { token, igrejas, carregando } = useIgreja();

  const aceitar = useMutation({
    mutationFn: () => api.aceitarConvite(token!, codigo),
    onSuccess: async (r) => {
      await cliente.invalidateQueries({ queryKey: ['eu'] });
      // Veio do "chamar gente para este ministério": vai direto para o pedido de entrar.
      if (ministerio) router.replace({ pathname: '/ministerio/[id]', params: { id: ministerio, igrejaId: r.igrejaId, pedir: '1' } });
    },
  });
  const igrejaNova = aceitar.data ? igrejas.find((i) => i.id === aceitar.data.igrejaId) : undefined;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Convite') }} />
      {aceitar.isSuccess ? (
        <>
          <TicoDiz humor="animado">
            {igrejaNova ? tr('Pronto! Você agora faz parte da {0}.', igrejaNova.nome) : tr('Pronto! Você entrou na igreja.')}
          </TicoDiz>
          <Apresentacao igrejaId={aceitar.data.igrejaId} token={token!} />
          <Cartao titulo={tr('E agora?')}>
            <Texto suave>{tr('Marque os dias em que não pode tocar, assim a liderança já monta a escala certa.')}</Texto>
            <Botao titulo={tr('Ver o ministério')} onPress={() => router.replace('/ministerio')} />
            <Botao secundario titulo={tr('Dias em que não posso tocar')} onPress={() => router.replace('/indisponibilidade')} />
          </Cartao>
        </>
      ) : (
        <>
          <TicoDiz humor="sorrindo">{ministerio ? tr('Chamaram você para servir no ministério! Bora?') : tr('Chamaram você para tocar junto! Bora?')}</TicoDiz>
          <Cartao titulo={tr('Convite para o ministério')}>
            <Texto>{tr('Código: {0}', codigo)}</Texto>
            {carregando ? <Texto suave>{tr('Carregando…')}</Texto> : !token ? (
              <>
                <Texto suave>{tr('Primeiro entre com o seu e-mail. Depois você volta aqui e aceita.')}</Texto>
                <Botao titulo={tr('Entrar para aceitar')} onPress={() => router.push('/entrar')} />
              </>
            ) : (
              <>
                {aceitar.isError && <Texto>{aceitar.error.message}</Texto>}
                <Botao titulo={ministerio ? tr('Continuar') : tr('Aceitar e entrar na igreja')} onPress={() => aceitar.mutate()}
                  carregando={aceitar.isPending} desabilitado={codigo.length < 4} />
              </>
            )}
          </Cartao>
        </>
      )}
    </Tela>
  );
}
