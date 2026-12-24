import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { IconeInstrumento } from '@/lib/instrumentos';
import { FUNCAO_DO_INSTRUMENTO, INSTRUMENTOS, type InstrumentoApi } from '@/lib/ministerio/cores';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

type Item = { instrumento: InstrumentoApi; nome: string; quantidade: number };

/** Instrumentos que a igreja tem, cada um com o ícone do tipo. Todos veem; a liderança edita. */
export default function InstrumentosDaIgreja() {
  const { igrejaId } = useLocalSearchParams<{ igrejaId: string }>();
  const { token } = useSessao();
  const cliente = useQueryClient();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const lista = useQuery({ queryKey: ['instrumentos', igrejaId], queryFn: () => api.instrumentosIgreja(token!, igrejaId), enabled: !!token });
  const papel = eu.data?.igrejas.find((i) => i.id === igrejaId)?.papel;
  const lider = papel === 'lider' || papel === 'admin';
  const [itens, setItens] = useState<Item[] | null>(null);

  useEffect(() => {
    if (lista.data && itens === null) setItens(lista.data.itens.map(({ instrumento, nome, quantidade }) => ({ instrumento, nome, quantidade })));
  }, [lista.data, itens]);

  const salvar = useMutation({
    mutationFn: () => api.definirInstrumentosIgreja(token!, igrejaId, (itens ?? []).map((i) => ({ ...i, nome: i.nome.trim() }))),
    onSuccess: (r) => {
      setItens(r.itens.map(({ instrumento, nome, quantidade }) => ({ instrumento, nome, quantidade })));
      return cliente.invalidateQueries({ queryKey: ['instrumentos', igrejaId] });
    },
  });
  const mudar = (n: number, parte: Partial<Item>) => setItens((v) => (v ?? []).map((x, i) => (i === n ? { ...x, ...parte } : x)));
  const validos = (itens ?? []).every((i) => i.nome.trim().length >= 2);

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Instrumentos da igreja'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {lista.isPending && <ActivityIndicator color={cores.primaria} />}
      {itens && itens.length === 0 && (
        <TicoDiz>{lider ? tr('Cadastra o que a igreja tem: teclado, bateria, caixas… Assim a escala sabe o que dá pra montar.') : tr('A liderança ainda não cadastrou os instrumentos da igreja.')}</TicoDiz>
      )}
      {itens && !lider && itens.length > 0 && (
        <Cartao titulo={tr('O que a igreja tem')}>
          {itens.map((i, n) => (
            <View key={n} style={estilos.linha}>
              <View style={estilos.icone}><IconeInstrumento funcao={FUNCAO_DO_INSTRUMENTO[i.instrumento]} cor={cores.primariaTexto} tamanho={22} /></View>
              <View style={{ flex: 1 }}><Texto forte>{i.nome}</Texto></View>
              {i.quantidade > 1 && <Text style={estilos.qtd}>{tr('×{0}', i.quantidade)}</Text>}
            </View>
          ))}
        </Cartao>
      )}
      {itens && lider && (
        <>
          {itens.map((i, n) => (
            <Cartao key={n}>
              <View style={estilos.tipos}>
                {INSTRUMENTOS.map((t) => {
                  const ativo = i.instrumento === t;
                  return (
                    <Pressable key={t} accessibilityRole="radio" aria-checked={ativo} accessibilityLabel={tr(FUNCAO_DO_INSTRUMENTO[t])}
                      onPress={() => mudar(n, { instrumento: t })} style={[estilos.tipo, ativo && estilos.tipoAtivo]}>
                      <IconeInstrumento funcao={FUNCAO_DO_INSTRUMENTO[t]} cor={ativo ? cores.sobrePrimaria : cores.primariaTexto} tamanho={20} />
                    </Pressable>
                  );
                })}
              </View>
              <View style={estilos.linha}>
                <View style={{ flex: 1 }}>
                  <Campo value={i.nome} onChangeText={(nome) => mudar(n, { nome })} placeholder={tr('{0} do templo', FUNCAO_DO_INSTRUMENTO[i.instrumento])} />
                </View>
                <Pressable accessibilityLabel={tr('Menos um')} style={estilos.mais} onPress={() => mudar(n, { quantidade: Math.max(1, i.quantidade - 1) })}>
                  <Text style={estilos.textoMais}>−</Text>
                </Pressable>
                <Text style={estilos.qtd}>{i.quantidade}</Text>
                <Pressable accessibilityLabel={tr('Mais um')} style={estilos.mais} onPress={() => mudar(n, { quantidade: Math.min(99, i.quantidade + 1) })}>
                  <Text style={estilos.textoMais}>+</Text>
                </Pressable>
                <Pressable accessibilityLabel={tr('Tirar {0}', i.nome || tr('instrumento'))} style={[estilos.mais, { backgroundColor: cores.alertaClaro }]}
                  onPress={() => setItens((v) => (v ?? []).filter((_, k) => k !== n))}>
                  <Text style={[estilos.textoMais, { color: cores.alerta }]}>✕</Text>
                </Pressable>
              </View>
            </Cartao>
          ))}
          <Botao secundario titulo={tr('Adicionar instrumento')} onPress={() => setItens((v) => [...(v ?? []), { instrumento: 'teclado', nome: '', quantidade: 1 }])} />
          {!validos && <Texto>{tr('Dê um nome a cada instrumento.')}</Texto>}
          {salvar.isError && <Texto>{salvar.error.message}</Texto>}
          {salvar.isSuccess && !salvar.isPending && <Texto suave>{tr('Lista salva.')}</Texto>}
          <Botao titulo={tr('Salvar lista')} onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={!validos} />
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  icone: { width: 40, height: 40, borderRadius: 20, backgroundColor: cores.primariaFundo, alignItems: 'center', justifyContent: 'center' },
  qtd: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto, minWidth: 22, textAlign: 'center' },
  tipos: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tipo: { width: 42, height: 42, borderRadius: raio.campo, alignItems: 'center', justifyContent: 'center', borderWidth: 2,
    borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  tipoAtivo: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  mais: { width: 36, height: 36, borderRadius: 18, backgroundColor: cores.neutroSuave, alignItems: 'center', justifyContent: 'center' },
  textoMais: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
});
