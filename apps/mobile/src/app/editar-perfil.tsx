import type { Instrumento } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { IconeInstrumento } from '@/lib/instrumentos';
import { FUNCAO_DO_INSTRUMENTO, INSTRUMENTOS } from '@/lib/ministerio/cores';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Meu nome (como aparece na escala) e o que eu toco em cada igreja. */
export default function EditarPerfil() {
  const { token } = useSessao();
  const cliente = useQueryClient();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const [nome, setNome] = useState('');
  useEffect(() => { if (eu.data) setNome((n) => n || eu.data.usuario.nome); }, [eu.data]);
  const salvarNome = useMutation({
    mutationFn: () => api.mudarNome(token!, nome.trim()),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['eu'] }),
  });
  const nomeMudou = !!eu.data && nome.trim() !== eu.data.usuario.nome;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Meu perfil', headerLeft: () => <BotaoVoltar para="/perfil" /> }} />
      {eu.isPending && <ActivityIndicator color={cores.primaria} />}
      {eu.data && (
        <>
          <TicoDiz humor="sorrindo">Põe o nome que o pessoal conhece. E me conta o que você toca, que eu ajudo a liderança a montar o rodízio.</TicoDiz>
          <Cartao titulo="Como você aparece na escala">
            <Campo value={nome} onChangeText={setNome} placeholder="Seu nome" maxLength={80} autoComplete="name" />
            {salvarNome.isError && <Texto>{salvarNome.error.message}</Texto>}
            {salvarNome.isSuccess && !nomeMudou && <Texto suave>Salvo ✓</Texto>}
            <Botao titulo="Salvar nome" onPress={() => salvarNome.mutate()} carregando={salvarNome.isPending}
              desabilitado={!nomeMudou || nome.trim().length < 2} />
          </Cartao>
          {eu.data.igrejas.map((i) => (
            <MeusInstrumentos key={i.id} token={token!} igrejaId={i.id} igrejaNome={i.nome} atuais={i.instrumentos}
              varias={eu.data.igrejas.length > 1} />
          ))}
        </>
      )}
    </Tela>
  );
}

function MeusInstrumentos({ token, igrejaId, igrejaNome, atuais, varias }: {
  token: string; igrejaId: string; igrejaNome: string; atuais: Instrumento[]; varias: boolean;
}) {
  const cliente = useQueryClient();
  const salvar = useMutation({
    mutationFn: (lista: Instrumento[]) => api.definirMeusInstrumentos(token, igrejaId, lista),
    onSuccess: () => Promise.all([
      cliente.invalidateQueries({ queryKey: ['eu'] }),
      cliente.invalidateQueries({ queryKey: ['membros', igrejaId] }),
    ]),
  });
  // Mostra na hora o que foi tocado, sem esperar a resposta.
  const marcados = salvar.isPending ? salvar.variables : atuais;
  const alternar = (t: Instrumento) =>
    salvar.mutate(marcados.includes(t) ? marcados.filter((x) => x !== t) : [...marcados, t]);
  return (
    <Cartao titulo={varias ? `O que eu toco na ${igrejaNome}` : 'O que eu toco'}>
      <View style={estilos.grade}>
        {INSTRUMENTOS.map((t) => {
          const ativo = marcados.includes(t as Instrumento);
          return (
            <Pressable key={t} accessibilityRole="checkbox" accessibilityState={{ checked: ativo }}
              accessibilityLabel={FUNCAO_DO_INSTRUMENTO[t]} onPress={() => alternar(t as Instrumento)}
              style={[estilos.opcao, ativo && estilos.ativa]}>
              <IconeInstrumento funcao={FUNCAO_DO_INSTRUMENTO[t]} cor={ativo ? cores.sobrePrimaria : cores.primariaTexto} tamanho={20} />
              <Text style={[estilos.rotulo, ativo && { color: cores.sobrePrimaria }]}>{FUNCAO_DO_INSTRUMENTO[t]}</Text>
            </Pressable>
          );
        })}
      </View>
      {salvar.isError && <Texto>{salvar.error.message}</Texto>}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  opcao: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14,
    borderRadius: raio.pilula, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao,
  },
  ativa: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  rotulo: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.texto },
});
