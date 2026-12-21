import { BotaoVoltar } from '@/lib/voltar';
import type { Culto, Musica } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { Avatar } from '@/lib/avatar';
import { FUNCOES, IconeInstrumento } from '@/lib/instrumentos';
import { Pilulas } from '@/lib/pilulas';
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

type Item = { musicaId: string; titulo: string; tom: string };

function Repertorio({ culto, igrejaId, token }: { culto: Culto; igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token, igrejaId) });
  const [itens, setItens] = useState<Item[]>([]);
  const [busca, setBusca] = useState('');
  const [novaTitulo, setNovaTitulo] = useState('');
  const [novaOrigem, setNovaOrigem] = useState('');

  // Começa com o que já está salvo.
  useEffect(() => {
    setItens(culto.repertorio.map((r) => ({ musicaId: r.musicaId, titulo: r.titulo, tom: r.tom ?? '' })));
  }, [culto.repertorio]);

  const encontradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const jaNoRepertorio = new Set(itens.map((i) => i.musicaId));
    const lista = (musicas.data?.itens ?? []).filter((m) => !jaNoRepertorio.has(m.id));
    return (termo ? lista.filter((m) => m.titulo.toLowerCase().includes(termo)) : lista).slice(0, 8);
  }, [busca, musicas.data, itens]);

  const salvar = useMutation({
    mutationFn: () => api.definirRepertorio(token, igrejaId, culto.id,
      itens.map((i) => ({ musicaId: i.musicaId, tom: i.tom.trim() || undefined }))),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
  });
  const cadastrar = useMutation({
    mutationFn: () => api.criarMusica(token, igrejaId, novaTitulo.trim(), novaOrigem.trim()),
    onSuccess: (m: Musica) => {
      setItens((v) => [...v, { musicaId: m.id, titulo: m.titulo, tom: '' }]);
      setNovaTitulo(''); setNovaOrigem('');
      return cliente.invalidateQueries({ queryKey: ['musicas-igreja', igrejaId] });
    },
  });

  const mover = (de: number, para: number) => setItens((v) => {
    if (para < 0 || para >= v.length) return v;
    const copia = [...v];
    const [item] = copia.splice(de, 1);
    copia.splice(para, 0, item!);
    return copia;
  });

  return (
    <Cartao titulo="Repertório">
      {itens.length === 0 && <Texto suave>Nenhuma música ainda.</Texto>}
      {itens.map((i, n) => (
        <View key={`${i.musicaId}-${n}`} style={estilos.itemRepertorio}>
        <View style={estilos.linha}>
          <Text style={estilos.ordem}>{n + 1}.</Text>
          <View style={{ flex: 1 }}><Texto>{i.titulo}</Texto></View>
          <Pressable accessibilityLabel="Subir" onPress={() => mover(n, n - 1)} style={estilos.seta}><Text style={estilos.textoSeta}>↑</Text></Pressable>
          <Pressable accessibilityLabel="Descer" onPress={() => mover(n, n + 1)} style={estilos.seta}><Text style={estilos.textoSeta}>↓</Text></Pressable>
          <Pressable accessibilityLabel={`Tirar ${i.titulo}`} onPress={() => setItens((v) => v.filter((_, k) => k !== n))}
            style={estilos.seta}><Text style={estilos.textoRemover}>✕</Text></Pressable>
        </View>
        <View style={{ paddingLeft: 30 }}>
          <SeletorTom compacto valor={i.tom} aoMudar={(t) => setItens((v) => v.map((x, k) => (k === n ? { ...x, tom: t } : x)))} />
        </View>
        </View>
      ))}

      <Text style={estilos.subtitulo}>Adicionar música</Text>
      <Campo value={busca} onChangeText={setBusca} placeholder="Buscar no catálogo…" />
      {encontradas.map((m) => (
        <Pressable key={m.id} onPress={() => setItens((v) => [...v, { musicaId: m.id, titulo: m.titulo, tom: m.tomOriginal ?? '' }])}
          style={estilos.resultado} accessibilityRole="button">
          <Text style={estilos.textoResultado}>{`+  ${m.titulo}`}</Text>
        </Pressable>
      ))}
      {musicas.data?.itens.length === 0 && <Texto suave>O catálogo da igreja está vazio. Cadastre a primeira abaixo.</Texto>}

      <Text style={estilos.subtitulo}>Não achou? Cadastre na igreja</Text>
      <Campo value={novaTitulo} onChangeText={setNovaTitulo} placeholder="Título" />
      <Campo value={novaOrigem} onChangeText={setNovaOrigem} placeholder="De onde veio (gravação, autor que liberou…)" />
      {cadastrar.isError && <Texto>{cadastrar.error.message}</Texto>}
      <Botao secundario titulo="Cadastrar e adicionar" onPress={() => cadastrar.mutate()} carregando={cadastrar.isPending}
        desabilitado={!novaTitulo.trim() || novaOrigem.trim().length < 3} />

      {salvar.isError && <Texto>{salvar.error.message}</Texto>}
      {salvar.isSuccess && !salvar.isPending && <Texto suave>Repertório salvo.</Texto>}
      <Botao titulo="Salvar repertório" onPress={() => salvar.mutate()} carregando={salvar.isPending} />
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  itemRepertorio: { gap: 6, paddingBottom: espaco.p, borderBottomWidth: 1, borderBottomColor: cores.linha },
  funcao: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  textoFuncao: { fontFamily: fontes.textoMedio, color: cores.textoSuave, fontSize: 13 },
  subtitulo: { fontFamily: fontes.titulo, fontSize: 15, color: cores.texto, marginTop: espaco.p },
  aviso: { fontFamily: fontes.textoMedio, color: cores.alerta, fontSize: 12 },
  remover: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: cores.alertaClaro },
  textoRemover: { fontFamily: fontes.textoForte, color: cores.alerta },
  ordem: { width: 22, fontFamily: fontes.titulo, color: cores.textoSuave },
  seta: { width: 36, height: 36, borderRadius: 18, backgroundColor: cores.neutroSuave, alignItems: 'center', justifyContent: 'center' },
  textoSeta: { fontFamily: fontes.textoForte, color: cores.texto },
  resultado: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14, backgroundColor: cores.primariaFundo },
  textoResultado: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
});
