import { BotaoVoltar } from '@/lib/voltar';
import type { Culto } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { Avatar } from '@/lib/avatar';
import { FUNCOES, IconeInstrumento } from '@/lib/instrumentos';
import { Pilulas } from '@/lib/pilulas';
import { ProntidaoEquipe } from '@/lib/prontidao';
import { Repertorio } from '@/lib/repertorio';
import { SeletorTom } from '@/lib/seletor-tom';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';

/** Tela do líder: monta a escala e o repertório de um culto. */
export default function MontarCulto() {
  const { id, igrejaId } = useLocalSearchParams<{ id: string; igrejaId: string }>();
  const { token } = useSessao();
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId), enabled: !!token });
  const culto = cultos.data?.itens.find((c) => c.id === id);

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Montar culto', headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {cultos.isPending && <ActivityIndicator />}
      {cultos.data && !culto && <Cartao titulo="Culto"><Texto>Culto não encontrado.</Texto></Cartao>}
      {culto && (
        <>
          <Cartao titulo={dataBonita(culto.data)}>{culto.local && <Texto suave>{culto.local}</Texto>}</Cartao>
          <Escala culto={culto} igrejaId={igrejaId} token={token!} />
          <ProntidaoEquipe cultoId={culto.id} igrejaId={igrejaId} token={token!} />
          <Repertorio culto={culto} igrejaId={igrejaId} token={token!} />
        </>
      )}
    </Tela>
  );
}

function Escala({ culto, igrejaId, token }: { culto: Culto; igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const membros = useQuery({ queryKey: ['membros', igrejaId], queryFn: () => api.membros(token, igrejaId) });
  const [membroId, setMembroId] = useState<string | null>(null);
  const [funcao, setFuncao] = useState<string | null>(null);
  const [tom, setTom] = useState('');
  const atualizar = () => cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] });

  const escalar = useMutation({
    mutationFn: () => api.escalar(token, igrejaId, culto.id, membroId!, funcao!, tom.trim()),
    onSuccess: () => { setMembroId(null); setFuncao(null); setTom(''); return atualizar(); },
  });
  const tirar = useMutation({ mutationFn: (escalaId: string) => api.desescalar(token, igrejaId, escalaId), onSuccess: atualizar });

  return (
    <Cartao titulo="Escala">
      {culto.escala.length === 0 && <Texto suave>Ninguém escalado ainda.</Texto>}
      {culto.escala.map((e) => (
        <View key={e.id} style={estilos.linha}>
          <Avatar nome={e.nome} tamanho={40} />
          <View style={{ flex: 1 }}>
            <Texto forte>{e.nome}</Texto>
            <View style={estilos.funcao}>
              <IconeInstrumento funcao={e.funcao} cor={cores.primariaTexto} tamanho={16} />
              <Text style={estilos.textoFuncao}>{`${e.funcao}${e.tom ? ` · tom ${e.tom}` : ''}`}</Text>
            </View>
            {e.indisponivel && <Text style={estilos.aviso}>Marcou que está indisponível nesta data</Text>}
          </View>
          <Pressable accessibilityLabel={`Tirar ${e.nome} da escala`} onPress={() => tirar.mutate(e.id)} style={estilos.remover}>
            <Text style={estilos.textoRemover}>Tirar</Text>
          </Pressable>
        </View>
      ))}

      <Text style={estilos.subtitulo}>Escalar alguém</Text>
      {membros.data && (
        <Pilulas opcoes={membros.data.itens.map((m) => ({ valor: m.id, rotulo: m.nome, icone: () => <Avatar nome={m.nome} tamanho={26} /> }))} valor={membroId} aoEscolher={setMembroId} />
      )}
      <Pilulas opcoes={FUNCOES.map((f) => ({ valor: f as string, rotulo: f,
        icone: (ativa: boolean) => <IconeInstrumento funcao={f} cor={ativa ? cores.sobrePrimaria : cores.primariaTexto} tamanho={18} /> }))}
        valor={funcao} aoEscolher={setFuncao} />
      <SeletorTom valor={tom} aoMudar={setTom} rotulo="Tom (opcional)" />
      {escalar.isError && <Texto>{escalar.error.message}</Texto>}
      <Botao titulo="Escalar" onPress={() => escalar.mutate()} carregando={escalar.isPending} desabilitado={!membroId || !funcao} />
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  funcao: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  textoFuncao: { fontFamily: fontes.textoMedio, color: cores.textoSuave, fontSize: 13 },
  subtitulo: { fontFamily: fontes.titulo, fontSize: 15, color: cores.texto, marginTop: espaco.p },
  aviso: { fontFamily: fontes.textoMedio, color: cores.alerta, fontSize: 12 },
  remover: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: cores.alertaClaro },
  textoRemover: { fontFamily: fontes.textoForte, color: cores.alerta },
});
