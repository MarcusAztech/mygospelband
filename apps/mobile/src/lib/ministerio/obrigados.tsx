import type { MembroDoMinisterio } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Avatar } from '../avatar';
import { Cartao, Texto } from '../componentes';
import { cores, espaco, fontes, raio } from '../tema';

const SUGESTOES = ['Valeu por servir com a gente!', 'Obrigado por chegar cedo e ajudar a montar.', 'Que bênção tocar com você!'];

/** "Obrigado" a quem serviu: quem é do ministério escolhe a pessoa e manda um recado curto; o ministério vê. */
export function ObrigadosDoMinisterio({ igrejaId, ministerioId, token, membros, meuId }: {
  igrejaId: string; ministerioId: string; token: string; membros: MembroDoMinisterio[]; meuId?: string;
}) {
  const cliente = useQueryClient();
  const chave = ['obrigados', ministerioId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.obrigados(token, igrejaId, ministerioId) });
  const [aberto, setAberto] = useState(false);
  const [para, setPara] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [verTodos, setVerTodos] = useState(false);
  const recarregar = () => void cliente.invalidateQueries({ queryKey: chave });
  const agradecer = useMutation({
    mutationFn: () => api.agradecer(token, igrejaId, ministerioId, { paraUsuarioId: para!, texto: texto.trim() }),
    onSuccess: () => { setAberto(false); setPara(null); setTexto(''); recarregar(); },
  });
  const apagar = useMutation({ mutationFn: (id: string) => api.apagarObrigado(token, igrejaId, ministerioId, id), onSuccess: recarregar });
  if (!q.data) return null;
  const { lideranca, itens } = q.data;
  const outros = membros.filter((p) => p.usuarioId !== meuId);
  const visiveis = verTodos ? itens : itens.slice(0, 4);

  return (
    <Cartao titulo="💛 Obrigados">
      {itens.length === 0 && <Texto suave>Alguém fez a diferença no último encontro? Agradeça aqui. A pessoa recebe no celular e o ministério vê.</Texto>}
      {visiveis.map((o) => (
        <View key={o.id} style={estilos.item}>
          <Text style={estilos.quem}>{`${o.de ?? 'Alguém'} → ${o.paraMim ? 'você' : o.para}`}</Text>
          <Text style={estilos.texto}>{o.texto}</Text>
          {(o.meu || lideranca) && (
            <Pressable accessibilityRole="button" accessibilityLabel={`Apagar o obrigado para ${o.para}`} disabled={apagar.isPending}
              onPress={() => apagar.mutate(o.id)} style={estilos.acao}>
              <Text style={estilos.alerta}>Apagar</Text>
            </Pressable>
          )}
        </View>
      ))}
      {itens.length > 4 && (
        <Pressable accessibilityRole="button" aria-expanded={verTodos} onPress={() => setVerTodos(!verTodos)} style={estilos.acao}>
          <Text style={estilos.link}>{verTodos ? 'Mostrar menos' : `Ver todos (${itens.length})`}</Text>
        </Pressable>
      )}
      {!aberto && outros.length > 0 && <Botao secundario titulo="Agradecer alguém" onPress={() => setAberto(true)} />}
      {aberto && (
        <View style={{ gap: espaco.p }}>
          <Text style={estilos.suave}>Para quem?</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p }}>
            {outros.map((p) => (
              <Pressable key={p.usuarioId} accessibilityRole="radio" aria-checked={para === p.usuarioId} onPress={() => setPara(p.usuarioId)}
                style={[estilos.chip, para === p.usuarioId && estilos.chipAtivo]}>
                <Avatar nome={p.nome} pixel={p.avatar} tamanho={24} />
                <Text style={estilos.chipTexto}>{p.nome.split(' ')[0]}</Text>
              </Pressable>
            ))}
          </View>
          <Campo value={texto} onChangeText={(t) => setTexto(t.slice(0, 200))} accessibilityLabel="Recado de agradecimento" placeholder="Ex.: Valeu por segurar o som no domingo!" multiline />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p }}>
            {SUGESTOES.map((s) => (
              <Pressable key={s} accessibilityRole="button" onPress={() => setTexto(s)} style={estilos.chip}>
                <Text style={estilos.chipTexto}>{s}</Text>
              </Pressable>
            ))}
          </View>
          {agradecer.isError && <Texto>{agradecer.error.message}</Texto>}
          <View style={{ flexDirection: 'row', gap: espaco.p }}>
            <View style={{ flex: 1 }}><Botao titulo="Mandar" onPress={() => agradecer.mutate()} carregando={agradecer.isPending} desabilitado={!para || texto.trim().length < 3} /></View>
            <View style={{ flex: 1 }}><Botao secundario titulo="Fechar" onPress={() => setAberto(false)} /></View>
          </View>
        </View>
      )}
    </Cartao>
  );
}

/** No Hoje: obrigados que a pessoa recebeu e ainda não viu. */
export function ObrigadosNoHoje({ igrejaId, token }: { igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const chave = ['obrigados-para-mim', igrejaId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.obrigadosParaMim(token, igrejaId), refetchInterval: 300000 });
  const visto = useMutation({ mutationFn: () => api.obrigadosVistos(token, igrejaId), onSuccess: () => void cliente.invalidateQueries({ queryKey: chave }) });
  const novos = (q.data?.itens ?? []).filter((o) => !o.visto);
  if (novos.length === 0) return null;
  return (
    <Cartao titulo={novos.length === 1 ? '💛 Alguém agradeceu você' : `💛 ${novos.length} pessoas agradeceram você`}>
      {novos.slice(0, 3).map((o) => (
        <View key={o.id} style={estilos.item}>
          <Text style={estilos.quem}>{`${o.de ?? 'Alguém'} · ${o.ministerio}`}</Text>
          <Text style={estilos.texto}>{o.texto}</Text>
        </View>
      ))}
      <Botao secundario titulo="Amém, obrigado!" onPress={() => visto.mutate()} carregando={visto.isPending} />
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  item: { gap: espaco.pp, padding: espaco.p, borderRadius: raio.campo, backgroundColor: cores.neutroSuave },
  quem: { fontFamily: fontes.textoForte, color: cores.textoSuave, fontSize: 13 },
  texto: { fontFamily: fontes.texto, color: cores.texto, fontSize: 15 },
  suave: { fontFamily: fontes.texto, color: cores.textoSuave, fontSize: 14 },
  chip: { minHeight: 44, paddingHorizontal: espaco.m, borderRadius: raio.pilula, flexDirection: 'row', alignItems: 'center', gap: espaco.pp, backgroundColor: cores.neutroSuave },
  chipAtivo: { backgroundColor: cores.primariaFundo },
  chipTexto: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 14 },
  acao: { minHeight: 44, justifyContent: 'center' },
  link: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
  alerta: { fontFamily: fontes.textoForte, color: cores.alerta, fontSize: 15 },
});
