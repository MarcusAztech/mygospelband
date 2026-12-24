import { trPronta } from '@/lib/idioma/prontas';
import { tr, LOCALE } from '@/lib/idioma';
import { caiNaRegra, descreverDiaFixo, lerRegraFixa, nomeDoMes, novoDiaFixo, PERIODOS_DO_DIA, type PeriodoDoDia } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { gradeDoMes, inicioDoDia, periodoDoDia, periodoEntre, rotuloPeriodo, type Periodo } from '@/lib/calendario';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';
import { usePedidos, useResponder } from '@/lib/ministerio/disponibilidade';
import { diaEMes } from '@/lib/disponibilidade';
import { pressionado } from '@/lib/acessivel';

/** Iniciais dos dias, de domingo a sábado, no idioma do app. */
const SEMANA = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2023, 0, 1 + i)).toLocaleDateString(LOCALE, { weekday: 'narrow', timeZone: 'UTC' }));
const DIAS = [tr('Dom'), tr('Seg'), tr('Ter'), tr('Qua'), tr('Qui'), tr('Sex'), tr('Sáb')];
const ORDENS: { valor: number | null; rotulo: string }[] = [
  { valor: null, rotulo: tr('Toda semana') }, { valor: 1, rotulo: tr('1ª semana') }, { valor: 2, rotulo: tr('2ª') },
  { valor: 3, rotulo: tr('3ª') }, { valor: 4, rotulo: tr('4ª') }, { valor: -1, rotulo: tr('Última semana') },
];

function Chips<T>({ opcoes, valor, mudar, rotulo }: { opcoes: { valor: T; rotulo: string }[]; valor: T; mudar: (v: T) => void; rotulo: string }) {
  return (
    <View style={estilos.igrejas} accessibilityLabel={rotulo}>
      {opcoes.map((o) => (
        <Pressable key={o.rotulo} accessibilityRole="button" {...pressionado(o.valor === valor)}
          onPress={() => mudar(o.valor)} style={[estilos.chip, o.valor === valor && estilos.chipAtivo]}>
          <Text style={[estilos.textoChip, o.valor === valor && { color: cores.sobrePrimaria }]}>{o.rotulo}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** A liderança pediu este mês: avisar que terminou de marcar. */
function TerminarPedido({ pedidoId, respondi, mes, prazo, token, igrejaId }: {
  pedidoId: string; respondi: boolean; mes: string; prazo: string; token: string; igrejaId: string;
}) {
  const responder = useResponder(token, igrejaId);
  return (
    <Cartao titulo={tr('Pedido da liderança: {0}', nomeDoMes(mes))}>
      {respondi ? (
        <Texto>{tr('✓ Você já avisou que terminou de marcar {0}. Se mudar algo, é só marcar ou apagar aqui.', nomeDoMes(mes))}</Texto>
      ) : (
        <View style={{ gap: espaco.p }}>
          <Texto>{tr('Marque no calendário os dias em que você não pode em {0} e avise que terminou, até {1}.', nomeDoMes(mes), diaEMes(prazo))}</Texto>
          <Botao titulo={tr('Pronto, terminei {0}', nomeDoMes(mes))} onPress={() => responder.mutate(pedidoId)} carregando={responder.isPending} />
          {responder.isError && <Texto>{responder.error.message}</Texto>}
        </View>
      )}
    </Cartao>
  );
}

/** "Todo domingo de manhã", "1º sábado do mês": para quem tem compromisso que se repete. */
function DiasFixos({ fixos, salvar, apagar, salvando }: {
  fixos: { id: string; inicio: string; fim: string; recorrencia: string }[];
  salvar: (p: { inicio: string; fim: string; recorrencia: string }) => void;
  apagar: (id: string) => void;
  salvando: boolean;
}) {
  const [semana, setSemana] = useState(0);
  const [ordem, setOrdem] = useState<number | null>(null);
  const [periodo, setPeriodo] = useState<PeriodoDoDia>('dia');
  const novo = novoDiaFixo({ semana, ordem }, periodo);
  return (
    <Cartao titulo={tr('Dias fixos')}>
      <Texto suave>{tr('Compromisso que se repete? Marca uma vez e vale para todos os meses.')}</Texto>
      <Chips rotulo={tr('Dia da semana')} opcoes={DIAS.map((rotulo, valor) => ({ valor, rotulo }))} valor={semana} mudar={setSemana} />
      <Chips rotulo={tr('Quando')} opcoes={ORDENS} valor={ordem} mudar={setOrdem} />
      <Chips rotulo={tr('Horário')} valor={periodo} mudar={setPeriodo}
        opcoes={(Object.keys(PERIODOS_DO_DIA) as PeriodoDoDia[]).map((valor) => ({ valor, rotulo: tr(PERIODOS_DO_DIA[valor].rotulo) }))} />
      <Botao titulo={tr('Marcar: {0}', trPronta(descreverDiaFixo(novo)))} onPress={() => salvar(novo)} carregando={salvando} />
      {fixos.map((f) => (
        <View key={f.id} style={estilos.linha}>
          <Text style={[estilos.textoLinha, { flex: 1 }]}>{trPronta(descreverDiaFixo(f))}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Apagar {0}', trPronta(descreverDiaFixo(f)))}
            onPress={() => apagar(f.id)} style={estilos.apagar}>
            <Text style={estilos.textoApagar}>{tr('Apagar')}</Text>
          </Pressable>
        </View>
      ))}
    </Cartao>
  );
}

/** Dias em que não posso tocar: um toque marca o começo, outro o fim (ou "Só este dia"). */
export default function TelaIndisponibilidade() {
  const params = useLocalSearchParams<{ igrejaId?: string; mes?: string; membroId?: string; nome?: string }>();
  // Liderança marcando por outra pessoa (avisou por fora do app): só a igreja dela, sem os pedidos do mês.
  const porOutro = params.membroId && params.igrejaId ? { membroId: params.membroId, nome: params.nome ?? tr('essa pessoa') } : null;
  const [pedida, setPedida] = useState(params.igrejaId ?? null);
  const { token, igrejas, igrejaId, igreja } = useIgreja(pedida);
  const cliente = useQueryClient();
  const hoje = inicioDoDia(new Date());
  const pedido = /^\d{4}-\d{2}$/.test(params.mes ?? '') ? params.mes!.split('-').map(Number) : null;
  const [mes, setMes] = useState(pedido ? { ano: pedido[0]!, mes: pedido[1]! - 1 } : { ano: hoje.getFullYear(), mes: hoje.getMonth() });
  const pedidos = usePedidos(porOutro ? null : token, igrejaId);
  const codigoMes = `${mes.ano}-${String(mes.mes + 1).padStart(2, '0')}`;
  const pedidoDoMes = pedidos.data?.itens.find((p) => p.mes === codigoMes);
  const [inicio, setInicio] = useState<Date | null>(null);
  const [aberto, setAberto] = useState<Periodo | null>(null);

  const chave = ['indisponibilidades', igrejaId, porOutro?.membroId ?? 'eu'];
  const lista = useQuery({
    queryKey: chave, queryFn: () => api.indisponibilidades(token!, igrejaId!, porOutro?.membroId), enabled: !!token && !!igrejaId,
  });
  const periodos = useMemo(() => (lista.data?.itens ?? []).filter((p) => !p.recorrencia), [lista.data]);
  const fixos = useMemo(() => (lista.data?.itens ?? []).flatMap((p) => (p.recorrencia ? [{ ...p, recorrencia: p.recorrencia }] : [])), [lista.data]);
  const regras = fixos.flatMap((f) => { const r = lerRegraFixa(f.recorrencia); return r ? [r] : []; });
  const futuros = periodos.filter((p) => new Date(p.fim) >= hoje);
  const atualizar = () => cliente.invalidateQueries({ queryKey: chave });

  const marcar = useMutation({
    mutationFn: (p: { inicio: string; fim: string; recorrencia?: string }) =>
      api.marcarIndisponivel(token!, igrejaId!, p.inicio, p.fim, p.recorrencia, porOutro?.membroId),
    onSuccess: () => { setInicio(null); return Promise.all([atualizar(), cliente.invalidateQueries({ queryKey: ['ficha'] })]); },
  });
  const apagar = useMutation({
    mutationFn: (id: string) => api.apagarIndisponibilidade(token!, igrejaId!, id),
    onSuccess: () => { setAberto(null); return Promise.all([atualizar(), cliente.invalidateQueries({ queryKey: ['ficha'] })]); },
  });

  function tocar(dia: Date) {
    const ja = periodoDoDia(dia, periodos);
    if (ja) { setInicio(null); setAberto(ja); return; }
    setAberto(null);
    if (!inicio) setInicio(dia);
    else marcar.mutate(periodoEntre(inicio, dia));
  }

  const grade = gradeDoMes(mes.ano, mes.mes);
  const nomeMes = new Date(mes.ano, mes.mes, 1).toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' })
    .replace(/^./, (c) => c.toUpperCase());
  const mudarMes = (d: number) => setMes(({ ano, mes: m }) => {
    const n = new Date(ano, m + d, 1);
    return { ano: n.getFullYear(), mes: n.getMonth() };
  });
  const noPassado = mes.ano === hoje.getFullYear() && mes.mes === hoje.getMonth();

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: porOutro ? tr('Dias em que {0} não pode', porOutro.nome.split(' ')[0]) : tr('Dias em que não posso tocar'),
        headerLeft: () => <BotaoVoltar para={porOutro ? `/membro-ficha?igrejaId=${params.igrejaId}&membroId=${porOutro.membroId}` : '/perfil'} /> }} />
      {porOutro
        ? <TicoDiz>{tr('{0} avisou por fora do app? Marca aqui por essa pessoa. O rodízio e a escala passam a respeitar.', porOutro.nome.split(' ')[0])}</TicoDiz>
        : <TicoDiz>{tr('Viagem, plantão, aniversário da sogra? Marca aqui. Quem monta a escala vê antes de te chamar.')}</TicoDiz>}

      {!porOutro && igrejas.length > 1 && (
        <View style={estilos.igrejas}>
          {igrejas.map((i) => (
            <Pressable key={i.id} accessibilityRole="button" {...pressionado(i.id === igrejaId)}
              onPress={() => { setPedida(i.id); setInicio(null); setAberto(null); }}
              style={[estilos.chip, i.id === igrejaId && estilos.chipAtivo]}>
              <Text style={[estilos.textoChip, i.id === igrejaId && { color: cores.sobrePrimaria }]}>{i.nome}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <Cartao titulo={igreja ? tr('Em {0}', igreja.nome) : tr('Calendário')}>
        <View style={estilos.cabecalho}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Mês anterior')} disabled={noPassado}
            onPress={() => mudarMes(-1)} style={[estilos.seta, noPassado && { opacity: 0.3 }]}>
            <Text style={estilos.textoSeta}>‹</Text>
          </Pressable>
          <Text style={estilos.mes}>{nomeMes}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Próximo mês')} onPress={() => mudarMes(1)} style={estilos.seta}>
            <Text style={estilos.textoSeta}>›</Text>
          </Pressable>
        </View>
        <View style={estilos.grade}>
          {SEMANA.map((d, i) => <Text key={`s${i}`} style={estilos.semana}>{d}</Text>)}
          {grade.map((dia, i) => {
            if (!dia) return <View key={`v${i}`} style={estilos.casa} />;
            const passado = dia < hoje;
            const marcado = !!periodoDoDia(dia, periodos);
            // Meio-dia do aparelho: o dia certo em qualquer fuso do Brasil.
            const fixo = !marcado && regras.some((r) => caiNaRegra(r, new Date(dia.getTime() + 12 * 3_600_000)));
            const escolhido = inicio?.getTime() === dia.getTime();
            const rotulo = dia.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
            return (
              <Pressable key={dia.toISOString()} disabled={passado} onPress={() => tocar(dia)}
                accessibilityRole="button" accessibilityLabel={`${rotulo}${marcado ? tr(', não posso') : fixo ? tr(', dia fixo em que não posso') : ''}`}
                style={[estilos.casa, marcado && estilos.marcado, fixo && estilos.fixo, escolhido && estilos.escolhido, passado && { opacity: 0.35 }]}>
                <Text style={[estilos.numero, (marcado || escolhido) && { color: escolhido ? cores.sobrePrimaria : cores.alerta }]}>
                  {dia.getDate()}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {inicio ? (
          <View style={{ gap: espaco.p }}>
            <Texto>{tr('Começa em {0}. Toque no último dia, ou:', rotuloPeriodo({ inicio: inicio.toISOString(), fim: inicio.toISOString() }))}</Texto>
            <Botao titulo={tr('Só este dia')} onPress={() => marcar.mutate(periodoEntre(inicio, inicio))} carregando={marcar.isPending} />
            <Botao secundario titulo={tr('Cancelar')} onPress={() => setInicio(null)} />
          </View>
        ) : aberto ? (
          <View style={{ gap: espaco.p }}>
            <Texto forte>{tr('Não posso: {0}', rotuloPeriodo(aberto))}</Texto>
            <Botao secundario titulo={tr('Agora eu posso (apagar)')} onPress={() => apagar.mutate(aberto.id)} carregando={apagar.isPending} />
          </View>
        ) : (
          <Texto suave>{porOutro ? tr('Toque no dia em que não pode. Para vários dias, toque no primeiro e depois no último.') : tr('Toque no dia em que você não pode. Para vários dias, toque no primeiro e depois no último.')}</Texto>
        )}
        {(marcar.isError || apagar.isError) && <Texto>{(marcar.error ?? apagar.error)!.message}</Texto>}
      </Cartao>

      <DiasFixos fixos={fixos} salvar={(p) => marcar.mutate(p)} apagar={(id) => apagar.mutate(id)} salvando={marcar.isPending} />

      {!porOutro && pedidoDoMes && token && igrejaId && <TerminarPedido pedidoId={pedidoDoMes.id} respondi={pedidoDoMes.respondi} mes={codigoMes}
        prazo={pedidoDoMes.prazo} token={token} igrejaId={igrejaId} />}

      <Cartao titulo={tr('Marcados')}>
        {futuros.length === 0 && <Texto suave>{tr('Nenhum dia marcado. Disponível para tudo, que bênção.')}</Texto>}
        {futuros.map((p) => (
          <View key={p.id} style={estilos.linha}>
            <Text style={estilos.textoLinha}>{rotuloPeriodo(p)}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Apagar {0}', rotuloPeriodo(p))}
              onPress={() => apagar.mutate(p.id)} style={estilos.apagar}>
              <Text style={estilos.textoApagar}>{tr('Apagar')}</Text>
            </Pressable>
          </View>
        ))}
      </Cartao>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  igrejas: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: raio.pilula, backgroundColor: cores.primariaClara },
  chipAtivo: { backgroundColor: cores.primaria },
  textoChip: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 14 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seta: { width: 40, height: 40, borderRadius: raio.pilula, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.primariaClara },
  textoSeta: { fontFamily: fontes.titulo, fontSize: 22, color: cores.primariaTexto, marginTop: -2 },
  mes: { fontFamily: fontes.titulo, fontSize: 17, color: cores.texto },
  grade: { flexDirection: 'row', flexWrap: 'wrap' },
  semana: { width: `${100 / 7}%`, textAlign: 'center', fontFamily: fontes.textoForte, color: cores.textoSuave, fontSize: 12, paddingVertical: 4 },
  casa: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: raio.campo },
  marcado: { backgroundColor: cores.alertaClaro },
  fixo: { borderWidth: 2, borderColor: cores.alerta, borderStyle: 'dashed' },
  escolhido: { backgroundColor: cores.primaria },
  numero: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  textoLinha: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  apagar: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: raio.pilula, backgroundColor: cores.alertaClaro },
  textoApagar: { fontFamily: fontes.textoForte, color: cores.alerta, fontSize: 14 },
});
