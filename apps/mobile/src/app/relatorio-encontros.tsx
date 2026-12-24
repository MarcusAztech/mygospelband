import { tr } from '@/lib/idioma';
import { NOMES_NOTA, type NotaEncontro } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { useIgreja } from '@/lib/igreja-atual';
import { Pilulas } from '@/lib/pilulas';
import { PERIODOS } from '@/lib/relatorio-escala';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

type Periodo = (typeof PERIODOS)[number]['valor'];
const cara = (m: number | null) => (m === null ? '—' : m >= 2.5 ? '🤩' : m >= 1.75 ? '🙂' : '😕');
const nota = (m: number | null) => (m === null ? tr('sem nota') : tr('{0} de 3', String(m).replace('.', ',')));
const MESES = [tr('jan'), tr('fev'), tr('mar'), tr('abr'), tr('mai'), tr('jun'), tr('jul'), tr('ago'), tr('set'), tr('out'), tr('nov'), tr('dez')];
const nomeTipo = (tipo: string, titulo: string | null) => titulo ?? (tipo === 'ensaio' ? tr('Ensaio') : tipo === 'evento' ? tr('Evento') : tr('Culto'));

/** Como foram os encontros, segundo quem tocou: para a liderança ver a tendência e o que mais pedem para melhorar. */
export default function TelaRelatorioEncontros() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const router = useRouter();
  const [periodo, setPeriodo] = useState<Periodo>('90');
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId!), enabled: !!token && !!igrejaId && lider });
  const [ministerioId, setMinisterioId] = useState('todos');
  const doMinisterio = ministerioId === 'todos' ? null : ministerioId;
  const q = useQuery({
    queryKey: ['relatorio-encontros', igrejaId, periodo, doMinisterio],
    queryFn: () => api.relatorioEncontros(token!, igrejaId!, Number(periodo), doMinisterio),
    enabled: !!token && !!igrejaId && lider,
  });
  const r = q.data;
  const fala = !r ? null : r.geral.comNota === 0
    ? tr('Ninguém contou como foi ainda. Depois de cada encontro, quem tocou recebe o pedido no celular.')
    : tr('Média {0} {1} em {2} {3}.', nota(r.geral.media), cara(r.geral.media), r.geral.comNota, r.geral.comNota === 1 ? 'encontro' : 'encontros')
      + (r.geral.taxaResposta !== null ? tr(' {0}% de quem tocou respondeu.', Math.round(r.geral.taxaResposta * 100)) : '');

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Como foram os encontros'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {!carregando && !lider ? <TicoDiz>{tr('Esse relatório é só para a liderança.')}</TicoDiz> : (
        <>
          <Pilulas opcoes={[...PERIODOS]} valor={periodo} aoEscolher={setPeriodo} />
          {(ministerios.data?.itens.length ?? 0) > 1 && (
            <Pilulas opcoes={[{ valor: 'todos', rotulo: tr('Todos os ministérios') }, ...ministerios.data!.itens.map((m) => ({ valor: m.id, rotulo: m.nome }))]}
              valor={ministerioId} aoEscolher={setMinisterioId} />
          )}
          {q.isError && <Texto>{q.error.message}</Texto>}
          {fala && <TicoDiz>{fala}</TicoDiz>}
          {r && r.porMes.length > 1 && (
            <Cartao titulo={tr('Por mês')}>
              <View style={estilos.meses}>
                {r.porMes.map((m) => (
                  <View key={m.mes} style={estilos.mes} accessibilityLabel={`${MESES[Number(m.mes.slice(5)) - 1]}: ${nota(m.media)}`}>
                    <View style={estilos.barraFundo}>
                      <View style={[estilos.barra, { height: `${m.media ? (m.media / 3) * 100 : 0}%` }]} />
                    </View>
                    <Text style={estilos.cara}>{cara(m.media)}</Text>
                    <Text style={estilos.nomeMes}>{MESES[Number(m.mes.slice(5)) - 1]}</Text>
                  </View>
                ))}
              </View>
            </Cartao>
          )}
          {r && r.encontros.length > 0 && (
            <Cartao titulo={tr('Encontros')}>
              {r.encontros.map((e) => (
                <Pressable key={e.cultoId} accessibilityRole="button" style={estilos.linha}
                  onPress={() => router.push({ pathname: '/culto/[id]', params: { id: e.cultoId, igrejaId: igrejaId! } })}>
                  <Text style={estilos.caraGrande}>{cara(e.media)}</Text>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={estilos.nome}>{`${nomeTipo(e.tipo, e.titulo)} · ${dataBonita(e.data)}`}</Text>
                    <Text style={estilos.suave}>
                      {e.responderam ? tr('{0} · {1} de {2} contaram', nota(e.media), e.responderam, e.naEscala) : tr('Ninguém contou ({0} na escala)', e.naEscala)}
                    </Text>
                    {e.melhorar.map((m, i) => <Text key={i} style={estilos.melhorar}>{`🔧 ${m}`}</Text>)}
                  </View>
                </Pressable>
              ))}
            </Cartao>
          )}
          {r && <Texto suave>{tr('Notas: 1 = {0}, 2 = {1}, 3 = {2}.', NOMES_NOTA[1 as NotaEncontro], NOMES_NOTA[2 as NotaEncontro], NOMES_NOTA[3 as NotaEncontro])}</Texto>}
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  meses: { flexDirection: 'row', gap: espaco.p, alignItems: 'flex-end' },
  mes: { flex: 1, alignItems: 'center', gap: 4 },
  barraFundo: { width: '70%', maxWidth: 36, height: 96, borderRadius: raio.campo / 2, backgroundColor: cores.neutroSuave, justifyContent: 'flex-end', overflow: 'hidden' },
  barra: { width: '100%', backgroundColor: cores.primaria, borderRadius: raio.campo / 2 },
  cara: { fontSize: 18 },
  nomeMes: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
  linha: { flexDirection: 'row', gap: espaco.m, paddingVertical: espaco.p, alignItems: 'flex-start' },
  caraGrande: { fontSize: 26, width: 34, textAlign: 'center' },
  nome: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  suave: { fontFamily: fontes.texto, fontSize: 14, color: cores.textoSuave },
  melhorar: { fontFamily: fontes.texto, fontSize: 14, color: cores.texto },
});
