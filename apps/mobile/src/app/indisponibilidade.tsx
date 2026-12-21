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

const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

/** Dias em que não posso tocar: um toque marca o começo, outro o fim (ou "Só este dia"). */
export default function TelaIndisponibilidade() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const [pedida, setPedida] = useState(params.igrejaId ?? null);
  const { token, igrejas, igrejaId, igreja } = useIgreja(pedida);
  const cliente = useQueryClient();
  const hoje = inicioDoDia(new Date());
  const [mes, setMes] = useState({ ano: hoje.getFullYear(), mes: hoje.getMonth() });
  const [inicio, setInicio] = useState<Date | null>(null);
  const [aberto, setAberto] = useState<Periodo | null>(null);

  const chave = ['indisponibilidades', igrejaId];
  const lista = useQuery({
    queryKey: chave, queryFn: () => api.indisponibilidades(token!, igrejaId!), enabled: !!token && !!igrejaId,
  });
  const periodos = useMemo(() => lista.data?.itens ?? [], [lista.data]);
  const futuros = periodos.filter((p) => new Date(p.fim) >= hoje);
  const atualizar = () => cliente.invalidateQueries({ queryKey: chave });

  const marcar = useMutation({
    mutationFn: (p: { inicio: string; fim: string }) => api.marcarIndisponivel(token!, igrejaId!, p.inicio, p.fim),
    onSuccess: () => { setInicio(null); return atualizar(); },
  });
  const apagar = useMutation({
    mutationFn: (id: string) => api.apagarIndisponibilidade(token!, igrejaId!, id),
    onSuccess: () => { setAberto(null); return atualizar(); },
  });

  function tocar(dia: Date) {
    const ja = periodoDoDia(dia, periodos);
    if (ja) { setInicio(null); setAberto(ja); return; }
    setAberto(null);
    if (!inicio) setInicio(dia);
    else marcar.mutate(periodoEntre(inicio, dia));
  }

  const grade = gradeDoMes(mes.ano, mes.mes);
  const nomeMes = new Date(mes.ano, mes.mes, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    .replace(/^./, (c) => c.toUpperCase());
  const mudarMes = (d: number) => setMes(({ ano, mes: m }) => {
    const n = new Date(ano, m + d, 1);
    return { ano: n.getFullYear(), mes: n.getMonth() };
  });
  const noPassado = mes.ano === hoje.getFullYear() && mes.mes === hoje.getMonth();

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Dias em que não posso tocar', headerLeft: () => <BotaoVoltar para="/perfil" /> }} />
      <TicoDiz>Viagem, plantão, aniversário da sogra? Marca aqui. Quem monta a escala vê antes de te chamar.</TicoDiz>

      {igrejas.length > 1 && (
        <View style={estilos.igrejas}>
          {igrejas.map((i) => (
            <Pressable key={i.id} accessibilityRole="button" accessibilityState={{ selected: i.id === igrejaId }}
              onPress={() => { setPedida(i.id); setInicio(null); setAberto(null); }}
              style={[estilos.chip, i.id === igrejaId && estilos.chipAtivo]}>
              <Text style={[estilos.textoChip, i.id === igrejaId && { color: cores.sobrePrimaria }]}>{i.nome}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <Cartao titulo={igreja ? `Em ${igreja.nome}` : 'Calendário'}>
        <View style={estilos.cabecalho}>
          <Pressable accessibilityRole="button" accessibilityLabel="Mês anterior" disabled={noPassado}
            onPress={() => mudarMes(-1)} style={[estilos.seta, noPassado && { opacity: 0.3 }]}>
            <Text style={estilos.textoSeta}>‹</Text>
          </Pressable>
          <Text style={estilos.mes}>{nomeMes}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Próximo mês" onPress={() => mudarMes(1)} style={estilos.seta}>
            <Text style={estilos.textoSeta}>›</Text>
          </Pressable>
        </View>
        <View style={estilos.grade}>
          {SEMANA.map((d, i) => <Text key={`s${i}`} style={estilos.semana}>{d}</Text>)}
          {grade.map((dia, i) => {
            if (!dia) return <View key={`v${i}`} style={estilos.casa} />;
            const passado = dia < hoje;
            const marcado = !!periodoDoDia(dia, periodos);
            const escolhido = inicio?.getTime() === dia.getTime();
            const rotulo = dia.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
            return (
              <Pressable key={dia.toISOString()} disabled={passado} onPress={() => tocar(dia)}
                accessibilityRole="button" accessibilityLabel={`${rotulo}${marcado ? ', não posso' : ''}`}
                style={[estilos.casa, marcado && estilos.marcado, escolhido && estilos.escolhido, passado && { opacity: 0.35 }]}>
                <Text style={[estilos.numero, (marcado || escolhido) && { color: escolhido ? cores.sobrePrimaria : cores.alerta }]}>
                  {dia.getDate()}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {inicio ? (
          <View style={{ gap: espaco.p }}>
            <Texto>{`Começa em ${rotuloPeriodo({ inicio: inicio.toISOString(), fim: inicio.toISOString() })}. Toque no último dia, ou:`}</Texto>
            <Botao titulo="Só este dia" onPress={() => marcar.mutate(periodoEntre(inicio, inicio))} carregando={marcar.isPending} />
            <Botao secundario titulo="Cancelar" onPress={() => setInicio(null)} />
          </View>
        ) : aberto ? (
          <View style={{ gap: espaco.p }}>
            <Texto forte>{`Não posso: ${rotuloPeriodo(aberto)}`}</Texto>
            <Botao secundario titulo="Agora eu posso (apagar)" onPress={() => apagar.mutate(aberto.id)} carregando={apagar.isPending} />
          </View>
        ) : (
          <Texto suave>Toque no dia em que você não pode. Para vários dias, toque no primeiro e depois no último.</Texto>
        )}
        {(marcar.isError || apagar.isError) && <Texto>{(marcar.error ?? apagar.error)!.message}</Texto>}
      </Cartao>

      <Cartao titulo="Marcados">
        {futuros.length === 0 && <Texto suave>Nenhum dia marcado. Disponível para tudo, que bênção.</Texto>}
        {futuros.map((p) => (
          <View key={p.id} style={estilos.linha}>
            <Text style={estilos.textoLinha}>{rotuloPeriodo(p)}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Apagar ${rotuloPeriodo(p)}`}
              onPress={() => apagar.mutate(p.id)} style={estilos.apagar}>
              <Text style={estilos.textoApagar}>Apagar</Text>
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
  escolhido: { backgroundColor: cores.primaria },
  numero: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  textoLinha: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  apagar: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: raio.pilula, backgroundColor: cores.alertaClaro },
  textoApagar: { fontFamily: fontes.textoForte, color: cores.alerta, fontSize: 14 },
});
