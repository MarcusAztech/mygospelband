import { tr } from '@/lib/idioma';
import { fraseDasTarefas, type Culto, type TarefaCulto } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { dataBonita } from '../datas';
import { nomeDoEvento } from '../evento';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes, raio } from '../tema';

const TODOS = '__todos';

/** Linha com a caixinha de "feito". Quem não pode marcar vê a caixinha apagada. */
function LinhaTarefa({ t, aoMarcar, extra }: { t: TarefaCulto; aoMarcar: (feita: boolean) => void; extra?: string }) {
  const quem = t.responsavel ? t.responsavel.nome : tr('Qualquer um da escala');
  return (
    <Pressable
      accessibilityRole="checkbox" aria-checked={t.feita} aria-disabled={!t.possoMarcar}
      accessibilityLabel={`${t.texto}, ${quem}`}
      disabled={!t.possoMarcar} onPress={() => aoMarcar(!t.feita)} style={estilos.linha}>
      <View style={[estilos.caixa, t.feita && estilos.caixaFeita, !t.possoMarcar && { opacity: 0.45 }]}>
        {t.feita && <Text style={estilos.visto}>✓</Text>}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[estilos.texto, t.feita && estilos.riscado]}>{t.texto}</Text>
        <Text style={estilos.quem}>{t.feita && t.feitaPor ? tr('Feita por {0}', t.feitaPor) : extra ?? quem}</Text>
      </View>
    </Pressable>
  );
}

/** Tarefas do encontro (levar os cabos, ligar o som...). A liderança cria e distribui; cada um marca o que é seu. */
export function TarefasDoCulto({ culto, igrejaId, token, lider }: { culto: Culto; igrejaId: string; token: string; lider: boolean }) {
  const cliente = useQueryClient();
  const chave = ['tarefas', culto.id];
  const q = useQuery({ queryKey: chave, queryFn: () => api.tarefas(token, igrejaId, culto.id) });
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token, igrejaId), enabled: lider });
  const [texto, setTexto] = useState('');
  const [resp, setResp] = useState<string>(TODOS);
  const [editando, setEditando] = useState(false);
  const recarregar = () => { void cliente.invalidateQueries({ queryKey: chave }); void cliente.invalidateQueries({ queryKey: ['minhas-tarefas', igrejaId] }); };
  const criar = useMutation({
    mutationFn: () => api.criarTarefa(token, igrejaId, culto.id, texto.trim(), resp === TODOS ? null : resp),
    onSuccess: () => { setTexto(''); recarregar(); },
  });
  const marcar = useMutation({ mutationFn: (v: { id: string; feita: boolean }) => api.marcarTarefa(token, igrejaId, v.id, v.feita), onSettled: recarregar });
  const apagar = useMutation({ mutationFn: (id: string) => api.apagarTarefa(token, igrejaId, id), onSuccess: recarregar });
  const copiar = useMutation({ mutationFn: (de: string) => api.copiarTarefas(token, igrejaId, culto.id, de), onSuccess: (r) => { cliente.setQueryData(chave, r); recarregar(); } });

  const itens = q.data?.itens ?? [];
  if (!lider && itens.length === 0) return null;
  // Pessoas da escala que são da igreja (convidado de fora não tem conta para marcar).
  const pessoas = [...new Map(culto.escala.filter((e) => e.usuarioId && !e.rascunho && e.confirmacao !== 'recusado').map((e) => [e.usuarioId!, e.nome])).entries()];
  const anterior = (cultos.data?.itens ?? [])
    .filter((c) => c.id !== culto.id && c.data < culto.data && (culto.ministerioId ? c.ministerioId === culto.ministerioId : true))
    .sort((a, b) => b.data.localeCompare(a.data))[0];
  const otimista = (id: string, feita: boolean) => {
    cliente.setQueryData(chave, { itens: itens.map((t) => (t.id === id ? { ...t, feita } : t)) });
    marcar.mutate({ id, feita });
  };

  return (
    <Cartao titulo={tr('Tarefas')} acao={itens.length ? <Etiqueta tom={itens.every((t) => t.feita) ? 'marca' : 'neutro'}>{fraseDasTarefas(itens)}</Etiqueta> : undefined}>
      {itens.length === 0 && <Texto suave>{tr('Quem leva os cabos? Quem liga o som? Crie as tarefas e escolha quem fica com cada uma.')}</Texto>}
      {itens.map((t) => (
        <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
          <View style={{ flex: 1 }}><LinhaTarefa t={t} aoMarcar={(f) => otimista(t.id, f)} /></View>
          {lider && editando && <Botao secundario titulo={tr('Tirar')} onPress={() => apagar.mutate(t.id)} />}
        </View>
      ))}
      {marcar.isError && <Texto suave>{tr('Não deu para marcar agora. Tente de novo.')}</Texto>}
      {lider && (
        <View style={{ gap: espaco.p, marginTop: espaco.p }}>
          <Campo placeholder={tr('Nova tarefa (ex.: levar os cabos)')} value={texto} onChangeText={setTexto} maxLength={200}
            onSubmitEditing={() => texto.trim().length >= 2 && criar.mutate()} />
          {texto.trim().length >= 2 && (
            <>
              <Texto suave>{tr('Quem faz?')}</Texto>
              <Pilulas opcoes={[{ valor: TODOS, rotulo: tr('Qualquer um da escala') }, ...pessoas.map(([id, nome]) => ({ valor: id, rotulo: nome }))]}
                valor={resp} aoEscolher={setResp} />
            </>
          )}
          <Botao titulo={tr('Criar tarefa')} carregando={criar.isPending} desabilitado={texto.trim().length < 2} onPress={() => criar.mutate()} />
          {criar.isError && <Texto suave>{criar.error.message}</Texto>}
          {itens.length === 0 && anterior && (
            <Botao secundario titulo={tr('Copiar as do encontro de {0}', dataBonita(anterior.data))} carregando={copiar.isPending} onPress={() => copiar.mutate(anterior.id)} />
          )}
          {itens.length > 0 && <Botao secundario titulo={editando ? tr('Pronto') : tr('Tirar tarefas')} onPress={() => setEditando(!editando)} />}
        </View>
      )}
    </Cartao>
  );
}

/** No Hoje: o que é meu fazer nos próximos encontros. Some quando não há nada. */
export function TarefasNoHoje({ igrejaId, token }: { igrejaId: string; token: string }) {
  const router = useRouter();
  const cliente = useQueryClient();
  const chave = ['minhas-tarefas', igrejaId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.minhasTarefas(token, igrejaId) });
  const marcar = useMutation({
    mutationFn: (v: { id: string; feita: boolean }) => api.marcarTarefa(token, igrejaId, v.id, v.feita),
    onSettled: () => void cliente.invalidateQueries({ queryKey: chave }),
  });
  const itens = (q.data?.itens ?? []).slice(0, 6);
  if (itens.length === 0) return null;
  const faltam = itens.filter((t) => !t.feita).length;
  const primeiro = itens[0]!.culto;
  return (
    <Cartao titulo={tr('Suas tarefas')} acao={<Etiqueta tom={faltam ? 'ambar' : 'marca'}>{faltam ? (faltam === 1 ? tr('1 por fazer') : tr('{0} por fazer', faltam)) : tr('Tudo feito')}</Etiqueta>}>
      {itens.map((t) => (
        <LinhaTarefa key={t.id} t={t} extra={`${t.culto.tipo !== 'culto' || t.culto.titulo ? `${nomeDoEvento(t.culto as never)} · ` : ''}${dataBonita(t.culto.data)}`}
          aoMarcar={(feita) => {
            cliente.setQueryData(chave, { itens: (q.data?.itens ?? []).map((x) => (x.id === t.id ? { ...x, feita } : x)) });
            marcar.mutate({ id: t.id, feita });
          }} />
      ))}
      <Botao secundario titulo={tr('Ver o encontro')} onPress={() => router.push({ pathname: '/culto/[id]', params: { id: primeiro.id, igrejaId } })} />
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.m, paddingVertical: espaco.p },
  caixa: {
    width: 26, height: 26, borderRadius: raio.campo / 2, borderWidth: 2, borderColor: cores.campoBorda,
    alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao,
  },
  caixaFeita: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  visto: { color: cores.sobrePrimaria, fontFamily: fontes.textoForte, fontSize: 15, lineHeight: 18 },
  texto: { color: cores.texto, fontFamily: fontes.textoMedio, fontSize: 16 },
  riscado: { textDecorationLine: 'line-through', color: cores.textoSuave },
  quem: { color: cores.textoSuave, fontFamily: fontes.texto, fontSize: 13 },
});
