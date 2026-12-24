import { tr, LOCALE } from '@/lib/idioma';
import { CategoriaPush, NOMES_CATEGORIA_PUSH, type CategoriaPush as Categoria } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { Aviso } from '@/lib/musicas/campos-musica';
import { desligarPush, estadoPush, idDesteAparelho, ligarPush } from '@/lib/push-web';
import { useSessao } from '@/lib/sessao';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';
import { cores, fontes } from '@/lib/tema';

/** Liga as notificações no aparelho: escala, lembrete, resposta que falta, recusa e repertório pronto. */
export default function TelaNotificacoes() {
  const { token } = useSessao();
  const cliente = useQueryClient();
  const estado = useQuery({ queryKey: ['push-estado'], queryFn: estadoPush });
  const aparelhos = useQuery({ queryKey: ['push-aparelhos', token], queryFn: () => api.meusAparelhosPush(token!), enabled: !!token });
  const atualizar = () => Promise.all([cliente.invalidateQueries({ queryKey: ['push-estado'] }), cliente.invalidateQueries({ queryKey: ['push-aparelhos'] })]);
  const ligar = useMutation({ mutationFn: () => ligarPush(token!), onSettled: atualizar });
  const desligar = useMutation({ mutationFn: () => desligarPush(token!), onSettled: atualizar });
  const tirar = useMutation({ mutationFn: (id: string) => api.desligarPush(token!, id), onSettled: atualizar });
  const testar = useMutation({ mutationFn: () => api.testarPush(token!) });
  const deste = idDesteAparelho();

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Notificações'), headerLeft: () => <BotaoVoltar para="/perfil" /> }} />
      <TicoDiz>{tr('Eu aviso no seu celular quando você entrar na escala, na véspera, quando faltar sua resposta e quando o repertório ficar pronto.')}</TicoDiz>

      <Cartao titulo={tr('Neste aparelho')}>
        {!token && <Texto>{tr('Entre no app para ligar as notificações.')}</Texto>}
        {token && estado.data === 'sem_suporte' && <Texto>{tr('Este navegador não mostra notificações de sites. No celular, use o Chrome (Android) ou o Safari (iPhone).')}</Texto>}
        {token && estado.data === 'tela_de_inicio' && (
          <Texto>{tr('No iPhone, primeiro ponha o app na tela de início: toque em Compartilhar e depois em "Adicionar à Tela de Início". Abra o app por lá e volte aqui.')}</Texto>
        )}
        {token && estado.data === 'bloqueado' && <Texto>{tr('As notificações deste site estão bloqueadas. Libere nas configurações do navegador e volte aqui.')}</Texto>}
        {token && estado.data === 'desligado' && <Botao titulo={tr('Ligar as notificações')} onPress={() => ligar.mutate()} carregando={ligar.isPending} />}
        {token && estado.data === 'ligado' && (
          <>
            <Texto forte>{tr('✓ Ligadas neste aparelho.')}</Texto>
            <Botao secundario titulo={tr('Mandar um teste')} onPress={() => testar.mutate()} carregando={testar.isPending} />
            {testar.data && <Texto suave>{testar.data.enviados ? tr('Pronto: deve aparecer em alguns segundos.') : tr('Não consegui entregar. Desligue e ligue de novo.')}</Texto>}
            <Botao secundario titulo={tr('Desligar neste aparelho')} onPress={() => desligar.mutate()} carregando={desligar.isPending} />
          </>
        )}
        {ligar.isError && <Aviso>{ligar.error.message}</Aviso>}
        <Texto suave>{tr('Os e-mails continuam chegando. Para parar os e-mails, use o link no fim de qualquer aviso.')}</Texto>
      </Cartao>

      {token && <OQueAvisar token={token} />}

      {(aparelhos.data?.itens.length ?? 0) > 0 && (
        <Cartao titulo={tr('Seus aparelhos')}>
          {aparelhos.data!.itens.map((a) => (
            <View key={a.id} style={{ gap: 4 }}>
              <Texto forte>{`${a.aparelho ?? tr('Aparelho')}${a.id === deste ? tr(' (este)') : ''}`}</Texto>
              <Texto suave>{tr('Ligado em {0}', new Date(a.criadoEm).toLocaleDateString(LOCALE))}</Texto>
              {a.id !== deste && <Botao secundario titulo={tr('Desligar')} onPress={() => tirar.mutate(a.id)} carregando={tirar.isPending && tirar.variables === a.id} />}
            </View>
          ))}
        </Cartao>
      )}
    </Tela>
  );
}

/** Cada grupo de notificação liga ou desliga para todos os aparelhos da pessoa. */
function OQueAvisar({ token }: { token: string }) {
  const cliente = useQueryClient();
  const prefs = useQuery({ queryKey: ['push-preferencias', token], queryFn: () => api.preferenciasPush(token) });
  const salvar = useMutation({
    mutationFn: (silenciados: Categoria[]) => api.definirPreferenciasPush(token, silenciados),
    onSuccess: (r) => cliente.setQueryData(['push-preferencias', token], r),
  });
  const silenciados = salvar.isPending ? salvar.variables : prefs.data?.silenciados ?? [];
  return (
    <Cartao titulo={tr('O que avisar no celular')}>
      {prefs.isError && <Aviso>{prefs.error.message}</Aviso>}
      {CategoriaPush.options.map((c) => {
        const ligado = !silenciados.includes(c);
        return (
          <Pressable key={c} accessibilityRole="switch" aria-checked={ligado} disabled={!prefs.data}
            onPress={() => salvar.mutate(ligado ? [...silenciados, c] : silenciados.filter((x) => x !== c))}
            style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 4 }}>
            <Text style={{ fontSize: 18, color: cores.texto }}>{ligado ? '☑' : '☐'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto }}>{NOMES_CATEGORIA_PUSH[c].nome}</Text>
              <Texto suave>{NOMES_CATEGORIA_PUSH[c].exemplo}</Texto>
            </View>
          </Pressable>
        );
      })}
      {salvar.isError && <Aviso>{salvar.error.message}</Aviso>}
      <Texto suave>{tr('Vale para todos os seus aparelhos. O teste sempre chega.')}</Texto>
    </Cartao>
  );
}
