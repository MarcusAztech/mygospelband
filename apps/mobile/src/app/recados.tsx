import type { Recado } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Avatar } from '@/lib/avatar';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { quandoFoi } from '@/lib/recados';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

function Marcar({ rotulo, ligado, aoTrocar }: { rotulo: string; ligado: boolean; aoTrocar: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: ligado }} onPress={aoTrocar} style={estilos.marcar}>
      <View style={[estilos.caixa, ligado && estilos.caixaLigada]}>{ligado && <Text style={estilos.visto}>✓</Text>}</View>
      <Text style={estilos.rotulo}>{rotulo}</Text>
    </Pressable>
  );
}

/** Mural da igreja: todo mundo lê; a liderança escreve, fixa e apaga. */
export default function TelaRecados() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId, igreja, lider } = useIgreja(params.igrejaId);
  const cliente = useQueryClient();
  const chave = ['recados', igrejaId];
  const lista = useQuery({ queryKey: chave, queryFn: () => api.recados(token!, igrejaId!), enabled: !!token && !!igrejaId });
  const [texto, setTexto] = useState('');
  const [fixar, setFixar] = useState(false);
  const [email, setEmail] = useState(false);
  const [apagando, setApagando] = useState<string | null>(null);
  const recarregar = () => cliente.invalidateQueries({ queryKey: chave });
  const criar = useMutation({
    mutationFn: () => api.criarRecado(token!, igrejaId!, texto.trim(), fixar, email),
    onSuccess: () => { setTexto(''); setFixar(false); setEmail(false); void recarregar(); },
  });
  const fixarRecado = useMutation({
    mutationFn: (r: Recado) => api.fixarRecado(token!, igrejaId!, r.id, !r.fixado),
    onSuccess: () => void recarregar(),
  });
  const apagar = useMutation({
    mutationFn: (id: string) => api.apagarRecado(token!, igrejaId!, id),
    onSuccess: () => { setApagando(null); void recarregar(); },
  });
  const agora = new Date();

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Mural de recados', headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {lider && (
        <Cartao titulo="Novo recado">
          <Campo value={texto} onChangeText={setTexto} multiline maxLength={1000} accessibilityLabel="Recado"
            placeholder="Ensaio geral sábado às 15h. Tragam as cifras impressas." style={estilos.campo} />
          <Marcar rotulo="Fixar no topo do mural" ligado={fixar} aoTrocar={() => setFixar(!fixar)} />
          <Marcar rotulo="Mandar também por e-mail para a igreja" ligado={email} aoTrocar={() => setEmail(!email)} />
          {criar.isError && <Texto>{criar.error.message}</Texto>}
          <Botao titulo="Publicar recado" onPress={() => criar.mutate()} carregando={criar.isPending} desabilitado={texto.trim().length < 2} />
        </Cartao>
      )}
      {lista.isError && <Texto>{lista.error.message}</Texto>}
      {lista.isSuccess && lista.data.itens.length === 0 && (
        <TicoDiz>{lider ? 'Mural vazio. Um recado aqui evita trinta mensagens repetidas no grupo.' : `Nenhum recado da liderança${igreja ? ` da ${igreja.nome}` : ''} por enquanto.`}</TicoDiz>
      )}
      {lista.data?.itens.map((r) => (
        <Cartao key={r.id} acao={r.fixado ? <Etiqueta tom="marca">📌 fixado</Etiqueta> : undefined}>
          <View style={estilos.autor}>
            <Avatar nome={r.autor?.nome ?? '?'} pixel={r.autor?.avatar ?? null} tamanho={32} />
            <Text style={estilos.nome}>{r.autor?.nome ?? 'Liderança'}</Text>
            <Text style={estilos.quando}>{quandoFoi(r.criadoEm, agora)}</Text>
          </View>
          <Text style={estilos.texto}>{r.texto}</Text>
          {lider && (apagando === r.id ? (
            <View style={estilos.acoes}>
              <Texto>Apagar este recado?</Texto>
              <Botao variante="ambar" titulo="Sim, apagar" onPress={() => apagar.mutate(r.id)} carregando={apagar.isPending} />
              <Botao secundario titulo="Não" onPress={() => setApagando(null)} />
            </View>
          ) : (
            <View style={estilos.acoes}>
              <Botao secundario titulo={r.fixado ? 'Soltar do topo' : 'Fixar no topo'} onPress={() => fixarRecado.mutate(r)} />
              <Botao secundario titulo="Apagar" onPress={() => setApagando(r.id)} />
            </View>
          ))}
        </Cartao>
      ))}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  campo: { minHeight: 96, textAlignVertical: 'top' },
  marcar: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4 },
  caixa: { width: 24, height: 24, borderRadius: raio.campo / 3, borderWidth: 2, borderColor: cores.campoBorda, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao },
  caixaLigada: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  visto: { color: cores.sobrePrimaria, fontFamily: fontes.textoForte, fontSize: 14 },
  rotulo: { fontFamily: fontes.textoMedio, fontSize: 15, color: cores.texto, flex: 1 },
  autor: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  nome: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto, flex: 1 },
  quando: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
  texto: { fontFamily: fontes.texto, fontSize: 16, lineHeight: 23, color: cores.texto },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p, alignItems: 'center' },
});
