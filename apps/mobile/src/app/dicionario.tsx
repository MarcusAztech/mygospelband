import { tr } from '@/lib/idioma';
import type { InstrumentoEnsino, TemaDoDicionario, TermoDoDicionario } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { aulasDoTermo, buscarTermos, TEMAS } from '@/lib/ensino/dicionario';
import { ExplicacaoDoTermo, useDicionario } from '@/lib/ensino/explicacao-do-termo';
import { ferramentaDoTermo } from '@/lib/ensino/ferramenta-do-termo';
import { INSTRUMENTOS_ENSINO } from '@/lib/ensino/instrumentos';
import { instrumentoDeclarado } from '@/lib/ensino/treino';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** O dicionário do músico: as palavras das aulas e da banda, com busca. Não pede login. */
export default function TelaDicionario() {
  const { termo: pedido } = useLocalSearchParams<{ termo?: string }>();
  const { token } = useSessao();
  const dicionario = useDicionario();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const meu = instrumentoDeclarado(eu.data?.igrejas);
  const [busca, setBusca] = useState('');
  const [tema, setTema] = useState<TemaDoDicionario | 'todos'>('todos');
  const [aberto, setAberto] = useState<string | null>(pedido ?? null);

  const itens = dicionario.data?.itens ?? [];
  const achados = buscarTermos(itens, busca, tema === 'todos' ? null : tema);
  // Quem chega por um link, ou por "Veja também", vê a palavra no alto, sem procurar na lista.
  const emDestaque = pedido && !busca ? itens.find((t) => t.id === pedido) : undefined;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Dicionário do músico'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {dicionario.isPending && <ActivityIndicator />}
      {dicionario.isError && (
        <Cartao titulo={tr('Dicionário do músico')}>
          <Aviso>{tr('Não consegui carregar o dicionário. {0}', dicionario.error.message)}</Aviso>
          <Botao secundario titulo={tr('Tentar de novo')} onPress={() => dicionario.refetch()} />
        </Cartao>
      )}
      {emDestaque && (
        <Cartao titulo={emDestaque.termo}>
          <Detalhe termo={emDestaque} itens={itens} meu={meu} />
        </Cartao>
      )}
      {dicionario.data && (
        <Cartao titulo={emDestaque ? tr('Todas as palavras') : undefined}>
          <Campo value={busca} onChangeText={setBusca} placeholder={tr('Buscar uma palavra')} accessibilityLabel={tr('Buscar uma palavra')} autoCorrect={false} />
          {!busca.trim() && <Pilulas valor={tema} aoEscolher={setTema} opcoes={[{ valor: 'todos', rotulo: tr('Todas') }, ...TEMAS]} />}
          {achados.length === 0 && <Texto suave>{tr('Não achei essa palavra. Tente só o começo dela.')}</Texto>}
          <View>
            {achados.filter((t) => t !== emDestaque).map((t) => (
              <Linha key={t.id} termo={t} aberta={aberto === t.id} aoTocar={() => setAberto(aberto === t.id ? null : t.id)}>
                <Detalhe termo={t} itens={itens} meu={meu} />
              </Linha>
            ))}
          </View>
        </Cartao>
      )}
    </Tela>
  );
}

function Linha({ termo, aberta, aoTocar, children }: { termo: TermoDoDicionario; aberta: boolean; aoTocar: () => void; children: ReactNode }) {
  return (
    <View style={estilos.linha}>
      <Pressable accessibilityRole="button" aria-expanded={aberta} onPress={aoTocar} style={estilos.cabecalho}>
        <Text style={estilos.nome}>{termo.termo}</Text>
        <Text style={estilos.sinal} aria-hidden>{aberta ? '−' : '+'}</Text>
      </Pressable>
      {aberta && <View style={estilos.detalhe}>{children}</View>}
    </View>
  );
}

function Detalhe({ termo, itens, meu }: { termo: TermoDoDicionario; itens: TermoDoDicionario[]; meu: InstrumentoEnsino | null }) {
  const router = useRouter();
  const parecidos = termo.veja.flatMap((id) => itens.find((t) => t.id === id) ?? []);
  const aulas = aulasDoTermo(termo, meu ? [meu] : []);
  const ferramenta = ferramentaDoTermo(termo.id);
  return (
    <>
      <ExplicacaoDoTermo termo={termo} />
      {ferramenta && (
        <>
          <Texto suave>{tr('Para experimentar')}</Texto>
          <Fila><Acao titulo={ferramenta.nome} aoTocar={() => router.push(ferramenta.rota)} /></Fila>
        </>
      )}
      {parecidos.length > 0 && (
        <>
          <Texto suave>{tr('Veja também')}</Texto>
          <Fila>{parecidos.map((t) => <Acao key={t.id} titulo={t.termo} aoTocar={() => router.push(`/dicionario?termo=${t.id}`)} />)}</Fila>
        </>
      )}
      {aulas.length > 0 && (
        <>
          <Texto suave>{tr('Nas aulas')}</Texto>
          <Fila>{aulas.map((a) => <Acao key={a.id} titulo={`${INSTRUMENTOS_ENSINO[a.instrumento].rotulo}: ${a.titulo}`} aoTocar={() => router.push(`/aula/${a.id}`)} />)}</Fila>
        </>
      )}
    </>
  );
}

const estilos = StyleSheet.create({
  linha: { borderBottomWidth: 1, borderBottomColor: cores.neutroSuave },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espaco.p, minHeight: 48 },
  nome: { flex: 1, fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
  sinal: { fontFamily: fontes.textoForte, fontSize: 20, color: cores.primariaTexto },
  detalhe: { gap: espaco.p, paddingBottom: espaco.m },
});
