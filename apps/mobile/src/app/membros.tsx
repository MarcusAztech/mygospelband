import { tr } from '@/lib/idioma';
import { frasesAoRemover, type Membro, type PapelMembro } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { api, baixarTexto } from '@/lib/api';
import { Avatar } from '@/lib/avatar';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { ehGestao, NOME_PAPEL, ordenarMembros, papeisQuePodeDar } from '@/lib/papeis';
import { Pilulas } from '@/lib/pilulas';
import { FUNCAO_DO_INSTRUMENTO } from '@/lib/ministerio/cores';
import { espaco } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Liderança vê quem está na igreja, muda o papel de cada um e tira quem saiu do ministério. */
export default function TelaMembros() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId, igreja, lider, carregando } = useIgreja(params.igrejaId);
  const router = useRouter();
  const [aberto, setAberto] = useState<string | null>(null);
  const membros = useQuery({
    queryKey: ['membros', igrejaId], queryFn: () => api.membros(token!, igrejaId!), enabled: !!token && !!igrejaId,
  });
  const lista = ordenarMembros(membros.data?.itens ?? []);
  const semMinisterio = lista.filter((m) => m.ministerios?.length === 0 && m.papel !== 'aluno');

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Pessoas da igreja'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {(carregando || membros.isPending) && <ActivityIndicator />}
      {!carregando && !lider && <Cartao titulo={tr('Só a liderança')}><Texto>{tr('Só a liderança muda os papéis das pessoas.')}</Texto></Cartao>}
      {lider && membros.data && (
        <>
          <TicoDiz humor="sorrindo">
            {tr('{0} {1} na {2}. Toque em alguém para ver a ficha ou mudar o papel.', lista.length, lista.length === 1 ? tr('pessoa') : tr('pessoas'), igreja?.nome ?? tr('igreja'))}
          </TicoDiz>
          {Platform.OS === 'web' && <BaixarPlanilha igrejaId={igrejaId!} token={token!} />}
          {semMinisterio.length > 0 && (
            <Cartao titulo={tr('Ainda sem ministério ({0})', semMinisterio.length)}>
              <Texto suave>{tr('Essas pessoas não aparecem na escala de nenhum ministério. Chame para um deles na página do ministério → Editar.')}</Texto>
              <Texto>{semMinisterio.map((m) => m.nome).join(', ')}</Texto>
            </Cartao>
          )}
          <Cartao titulo={tr('Quem está na igreja')}>
            {lista.map((m) => (
              <View key={m.id}>
                <Pressable accessibilityRole="button" aria-expanded={aberto === m.id}
                  onPress={() => setAberto(aberto === m.id ? null : m.id)} style={estilos.linha}>
                  <Avatar nome={m.nome} pixel={m.avatar} tamanho={36} />
                  <View style={{ flex: 1 }}>
                    <Texto forte>{m.nome}</Texto>
                    {m.instrumentos.length > 0 && <Texto suave>{m.instrumentos.map((i) => FUNCAO_DO_INSTRUMENTO[i]).join(' · ')}</Texto>}
                    {m.maxPorMes !== null && <Texto suave>{tr('Topa tocar até {0} por mês', m.maxPorMes === 1 ? tr('1 vez') : tr('{0} vezes', m.maxPorMes))}</Texto>}
                    {!!m.ministerios?.length && <Texto suave>{`🎵 ${m.ministerios.join(' · ')}`}</Texto>}
                    {!!m.minPorMes && <Texto suave>{tr('Quer tocar pelo menos {0} por mês', m.minPorMes === 1 ? tr('1 vez') : tr('{0} vezes', m.minPorMes))}</Texto>}
                  </View>
                  <View style={{ justifyContent: 'center' }}><Etiqueta tom={ehGestao(m.papel) ? 'marca' : 'neutro'}>{NOME_PAPEL[m.papel]}</Etiqueta></View>
                </Pressable>
                {aberto === m.id && igreja && (
                  <Botao secundario titulo={tr('Ver a ficha de {0}', m.nome.split(' ')[0])}
                    onPress={() => router.push({ pathname: '/membro-ficha', params: { igrejaId: igrejaId!, membroId: m.id } })} />
                )}
                {aberto === m.id && igreja && (
                  <EditarMembro membro={m} igrejaId={igrejaId!} token={token!} meuPapel={igreja.papel}
                    aoTerminar={() => setAberto(null)} />
                )}
              </View>
            ))}
          </Cartao>
          <Botao secundario titulo={tr('Convidar mais gente')} onPress={() => router.push('/perfil')} />
        </>
      )}
    </Tela>
  );
}

/** Só no navegador: baixa a lista de pessoas numa planilha que abre no Excel (sem e-mail nem telefone). */
function BaixarPlanilha({ igrejaId, token }: { igrejaId: string; token: string }) {
  const [erro, setErro] = useState<string | null>(null);
  const [baixando, setBaixando] = useState(false);
  const baixar = async () => {
    setErro(null); setBaixando(true);
    try {
      const csv = await baixarTexto(token, `/v1/igrejas/${igrejaId}/membros/planilha`);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      a.download = 'pessoas.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) { setErro((e as Error).message); } finally { setBaixando(false); }
  };
  return (
    <View style={{ gap: espaco.p }}>
      <Botao secundario titulo={tr('📥 Baixar a lista em planilha (Excel)')} onPress={() => void baixar()} carregando={baixando} />
      {erro && <Texto>{erro}</Texto>}
    </View>
  );
}

function EditarMembro({ membro, igrejaId, token, meuPapel, aoTerminar }: {
  membro: Membro; igrejaId: string; token: string; meuPapel: PapelMembro; aoTerminar: () => void;
}) {
  const cliente = useQueryClient();
  const [confirmar, setConfirmar] = useState(false);
  const atualizar = () => Promise.all([
    cliente.invalidateQueries({ queryKey: ['membros', igrejaId] }),
    cliente.invalidateQueries({ queryKey: ['eu'] }),
  ]);
  const papel = useMutation({
    mutationFn: (p: PapelMembro) => api.alterarPapel(token, igrejaId, membro.id, p),
    onSuccess: async () => { await atualizar(); aoTerminar(); },
  });
  const remover = useMutation({
    mutationFn: () => api.removerMembro(token, igrejaId, membro.id),
    onSuccess: async () => { await atualizar(); aoTerminar(); },
  });
  const aoRemover = useQuery({
    queryKey: ['ao-remover', igrejaId, membro.id], queryFn: () => api.aoRemoverMembro(token, igrejaId, membro.id), enabled: confirmar,
  });
  const frases = aoRemover.data ? frasesAoRemover(aoRemover.data) : [];
  const opcoes = papeisQuePodeDar(meuPapel).map((p) => ({ valor: p, rotulo: NOME_PAPEL[p] }));
  const primeiro = membro.nome.split(' ')[0];
  return (
    <View style={estilos.editar}>
      <Texto suave>{tr('Papel')}</Texto>
      <Pilulas opcoes={opcoes} valor={membro.papel} aoEscolher={(p) => p !== membro.papel && papel.mutate(p)} />
      {papel.isError && <Texto>{papel.error.message}</Texto>}
      {!confirmar ? (
        <Botao secundario titulo={tr('Tirar {0} da igreja', primeiro)} onPress={() => setConfirmar(true)} />
      ) : (
        <>
          <Texto>{tr('{0} sai da igreja e das escalas daqui. Para voltar, precisa de um convite novo.', primeiro)}</Texto>
          {frases.length > 0 && <Texto suave>{frases.map((f) => `• ${f}`).join('\n')}</Texto>}
          {remover.isError && <Texto>{remover.error.message}</Texto>}
          <Botao variante="ambar" titulo={tr('Sim, tirar da igreja')} onPress={() => remover.mutate()} carregando={remover.isPending} />
          <Botao secundario titulo={tr('Não')} onPress={() => setConfirmar(false)} />
        </>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: espaco.p, minHeight: 48 },
  editar: { gap: espaco.p, paddingBottom: espaco.m, paddingLeft: 44 },
});
