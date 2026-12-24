import { tr } from '@/lib/idioma';
import { type InstrumentoEnsino, type Ministerio } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { EscolherAula, semEscolha } from '@/lib/ensino/aulas-indicadas';
import { fraseDoGrupo, quemToca } from '@/lib/ensino/indicadas';
import { INSTRUMENTOS_ENSINO } from '@/lib/ensino/instrumentos';
import { useIgreja } from '@/lib/igreja-atual';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** A liderança indica a mesma aula a várias pessoas e acompanha quem já fez. */
export default function AulasIndicadas() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const router = useRouter();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const [indicando, setIndicando] = useState(false);
  const [feito, setFeito] = useState<string | null>(null);
  const ligado = !!token && !!igrejaId && lider;
  const lista = useQuery({ queryKey: ['aulas-indicadas', igrejaId, 'igreja'], queryFn: () => api.aulasDaIgreja(token!, igrejaId!), enabled: ligado });
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId!), enabled: ligado });
  const comGente = (ministerios.data?.itens ?? []).filter((m) => m.membros.length > 0);
  const itens = lista.data?.itens ?? [];

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Aulas indicadas'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {carregando && <ActivityIndicator />}
      {!carregando && !lider && <Cartao titulo={tr('Só a liderança')}><Texto>{tr('Indicar aulas é só para a liderança. As suas aparecem na Escola.')}</Texto></Cartao>}
      {feito && <Cartao><View accessibilityLiveRegion="polite"><Texto forte>{feito}</Texto></View></Cartao>}
      {ligado && indicando && comGente.length > 0 && (
        <Indicar token={token} igrejaId={igrejaId} ministerios={comGente} aoFechar={(frase) => { setIndicando(false); setFeito(frase); }} />
      )}
      {ligado && !indicando && ministerios.isSuccess && (comGente.length
        ? <Botao titulo={tr('Indicar uma aula')} onPress={() => { setFeito(null); setIndicando(true); }} />
        : <Cartao><Texto>{tr('Coloque as pessoas num ministério para indicar aulas a elas.')}</Texto></Cartao>)}
      {ministerios.isError && <Cartao><Texto>{ministerios.error.message}</Texto></Cartao>}
      {ligado && lista.isPending && <ActivityIndicator />}
      {lista.isError && <Cartao><Texto>{lista.error.message}</Texto></Cartao>}
      {lista.isSuccess && itens.length === 0 && !indicando && (
        <Cartao titulo={tr('Nenhuma aula indicada')}><Texto>{tr('Escolha uma aula e quem vai fazer. Ela entra na frente do treino de cada pessoa, com aviso no celular.')}</Texto></Cartao>
      )}
      {itens.map((i) => (
        <Cartao key={i.aulaId} titulo={i.titulo} acao={<Etiqueta tom={i.feitas === i.pessoas.length ? 'marca' : 'ambar'}>{tr('{0} de {1}', i.feitas, i.pessoas.length)}</Etiqueta>}>
          <Texto suave>{INSTRUMENTOS_ENSINO[i.instrumento].rotulo}</Texto>
          {i.pessoas.map((p) => (
            <Pressable key={p.membroId} accessibilityRole="link" accessibilityLabel={tr('{0}, {1}. Abrir a ficha', p.nome, p.feitaEm ? tr('já fez') : tr('ainda não fez'))} style={estilos.linha}
              onPress={() => router.push({ pathname: '/membro-ficha', params: { igrejaId: igrejaId!, membroId: p.membroId } })}>
              <Text style={[estilos.sinal, p.feitaEm && { color: cores.certo }]}>{p.feitaEm ? '✓' : '○'}</Text>
              <Text style={estilos.nome}>{p.nome}</Text>
              <Text style={estilos.sub}>{p.feitaEm ? tr('fez') : tr('ainda não')}</Text>
            </Pressable>
          ))}
        </Cartao>
      ))}
      {itens.length > 0 && <Texto suave>{tr('Os últimos 60 dias. Você vê se a aula foi feita; a nota só a própria pessoa vê.')}</Texto>}
    </Tela>
  );
}

function Indicar({ token, igrejaId, ministerios, aoFechar }: { token: string; igrejaId: string; ministerios: Ministerio[]; aoFechar: (frase: string | null) => void }) {
  const cliente = useQueryClient();
  const [ministerioId, setMinisterioId] = useState(ministerios[0]!.id);
  const pessoas = ministerios.find((m) => m.id === ministerioId)?.membros ?? [];
  const [escolha, setEscolha] = useState(semEscolha('teclado'));
  const [marcados, setMarcados] = useState(() => quemToca(pessoas, 'teclado'));
  const marcarQuemToca = (id: string, instrumento: InstrumentoEnsino) => setMarcados(quemToca(ministerios.find((m) => m.id === id)?.membros ?? [], instrumento));
  const indicar = useMutation({
    mutationFn: (aulaId: string) => api.indicarEmGrupo(token, igrejaId, { aulaId, membroIds: marcados, recado: escolha.recado.trim() || undefined }),
    onSuccess: async (r) => { await cliente.invalidateQueries({ queryKey: ['aulas-indicadas'] }); aoFechar(fraseDoGrupo(r)); },
  });
  const todos = marcados.length === pessoas.length;
  return (
    <Cartao titulo={tr('Indicar uma aula')}>
      {ministerios.length > 1 && <Texto forte>{tr('Ministério')}</Texto>}
      {ministerios.length > 1 && (
        <Pilulas opcoes={ministerios.map((m) => ({ valor: m.id, rotulo: m.nome }))} valor={ministerioId}
          aoEscolher={(id) => { setMinisterioId(id); marcarQuemToca(id, escolha.instrumento); }} />
      )}
      <EscolherAula escolha={escolha} aoMudar={(e) => { if (e.instrumento !== escolha.instrumento) marcarQuemToca(ministerioId, e.instrumento); setEscolha(e); }} />
      <Texto forte>{tr('Quem vai fazer')}</Texto>
      <Texto suave>{tr('Quem toca o instrumento já vem marcado.')}</Texto>
      {pessoas.map((p) => {
        const ativo = marcados.includes(p.membroId);
        return (
          <Pressable key={p.membroId} accessibilityRole="checkbox" aria-checked={ativo} accessibilityLabel={p.nome} style={estilos.linha}
            onPress={() => setMarcados(ativo ? marcados.filter((m) => m !== p.membroId) : [...marcados, p.membroId])}>
            <View style={[estilos.caixa, ativo && estilos.caixaMarcada]}>{ativo && <Text style={estilos.visto}>✓</Text>}</View>
            <Text style={estilos.nome}>{p.nome}</Text>
          </Pressable>
        );
      })}
      <Botao secundario titulo={todos ? tr('Desmarcar todos') : tr('Marcar todos')} onPress={() => setMarcados(todos ? [] : pessoas.map((p) => p.membroId))} />
      <Botao titulo={marcados.length === 1 ? tr('Indicar para 1 pessoa') : tr('Indicar para {0} pessoas', marcados.length)} carregando={indicar.isPending}
        desabilitado={!escolha.aulaId || marcados.length === 0} onPress={() => escolha.aulaId && indicar.mutate(escolha.aulaId)} />
      <Botao secundario titulo={tr('Cancelar')} onPress={() => aoFechar(null)} />
      {indicar.isError && <Texto suave>{indicar.error.message}</Texto>}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p + 2, minHeight: 44 },
  sinal: { fontFamily: fontes.textoForte, fontSize: 16, width: 20, textAlign: 'center', color: cores.textoSuave },
  nome: { flex: 1, fontFamily: fontes.textoMedio, fontSize: 16, color: cores.texto },
  sub: { fontFamily: fontes.textoMedio, fontSize: 13, color: cores.textoSuave },
  caixa: { width: 26, height: 26, borderRadius: raio.campo / 2, borderWidth: 2, borderColor: cores.campoBorda, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao },
  caixaMarcada: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  visto: { color: cores.sobrePrimaria, fontFamily: fontes.textoForte, fontSize: 15, lineHeight: 18 },
});
