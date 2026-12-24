import { tr } from '@/lib/idioma';
import { nomeDoMes } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { diaEMes, mesesParaPedir, prazoEmDias } from '@/lib/disponibilidade';
import { useIgreja } from '@/lib/igreja-atual';
import { Acompanhamento, chavePedidos, usePedidos } from '@/lib/ministerio/disponibilidade';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';
import { pressionado } from '@/lib/acessivel';

const PRAZOS = [{ dias: 3, rotulo: tr('Em 3 dias') }, { dias: 7, rotulo: tr('Em 1 semana') }, { dias: 14, rotulo: tr('Em 2 semanas') }];

/** Liderança: pedir a todos os dias em que não podem no mês, e acompanhar quem já marcou. */
export default function TelaDisponibilidade() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId, lider } = useIgreja(params.igrejaId);
  const router = useRouter();
  const cliente = useQueryClient();
  const pedidos = usePedidos(token, igrejaId);
  const jaPedidos = new Set((pedidos.data?.itens ?? []).map((p) => p.mes));
  const meses = mesesParaPedir().filter((m) => !jaPedidos.has(m));
  const [mes, setMes] = useState<string | null>(null);
  const [dias, setDias] = useState(7);
  const escolhido = mes && meses.includes(mes) ? mes : meses[0] ?? null;
  const atualizar = () => cliente.invalidateQueries({ queryKey: chavePedidos(igrejaId ?? '') });
  const pedir = useMutation({
    mutationFn: () => api.pedirDisponibilidade(token!, igrejaId!, escolhido!, prazoEmDias(dias)),
    onSuccess: atualizar,
  });
  const lembrar = useMutation({ mutationFn: (id: string) => api.cobrarDisponibilidade(token!, igrejaId!, id) });
  const apagar = useMutation({ mutationFn: (id: string) => api.apagarPedidoDisponibilidade(token!, igrejaId!, id), onSuccess: atualizar });

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Disponibilidade do mês'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      <TicoDiz>{tr('Antes de montar a escala, pergunta quem pode. Todo mundo recebe um e-mail, marca os dias e você vê quem falta.')}</TicoDiz>
      {!lider && <Texto>{tr('Só a liderança pede a disponibilidade do mês.')}</Texto>}
      {lider && escolhido && (
        <Cartao titulo={tr('Pedir a todos')}>
          <Text style={estilos.rotulo}>{tr('Mês')}</Text>
          <View style={estilos.chips}>
            {meses.map((m) => (
              <Pressable key={m} accessibilityRole="button" {...pressionado(m === escolhido)} onPress={() => setMes(m)}
                style={[estilos.chip, m === escolhido && estilos.chipAtivo]}>
                <Text style={[estilos.textoChip, m === escolhido && { color: cores.sobrePrimaria }]}>{nomeDoMes(m).replace(/^./, (c) => c.toUpperCase())}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={estilos.rotulo}>{tr('Prazo para marcar')}</Text>
          <View style={estilos.chips}>
            {PRAZOS.map((p) => (
              <Pressable key={p.dias} accessibilityRole="button" {...pressionado(p.dias === dias)} onPress={() => setDias(p.dias)}
                style={[estilos.chip, p.dias === dias && estilos.chipAtivo]}>
                <Text style={[estilos.textoChip, p.dias === dias && { color: cores.sobrePrimaria }]}>{`${p.rotulo} (${diaEMes(prazoEmDias(p.dias))})`}</Text>
              </Pressable>
            ))}
          </View>
          {pedir.isError && <Texto>{pedir.error.message}</Texto>}
          <Botao titulo={tr('Pedir a disponibilidade de {0}', nomeDoMes(escolhido))} onPress={() => pedir.mutate()} carregando={pedir.isPending} />
        </Cartao>
      )}
      {(pedidos.data?.itens ?? []).map((p) => (
        <Cartao key={p.id} titulo={`${nomeDoMes(p.mes, true).replace(/^./, (c) => c.toUpperCase())}`}>
          <Acompanhamento p={p} igrejaId={igrejaId!} />
          {lider && !!p.acompanhamento?.faltam.length && (
            lembrar.isSuccess && lembrar.variables === p.id
              ? <Texto suave>{tr('Lembrete enviado no celular de {0} {1}.', lembrar.data.lembrados, lembrar.data.lembrados === 1 ? tr('pessoa') : tr('pessoas'))}</Texto>
              : <Botao secundario titulo={tr('🔔 Lembrar quem falta ({0})', p.acompanhamento.faltam.length)} onPress={() => lembrar.mutate(p.id)}
                carregando={lembrar.isPending && lembrar.variables === p.id} />
          )}
          {lembrar.isError && lembrar.variables === p.id && <Texto>{lembrar.error.message}</Texto>}
          {lider && (
            <Botao titulo={tr('Montar a escala de {0}', nomeDoMes(p.mes))}
              onPress={() => router.push({ pathname: '/escala-mes', params: { igrejaId: igrejaId!, mes: p.mes } })} />
          )}
          {lider && <Botao secundario titulo={tr('Apagar o pedido')} onPress={() => apagar.mutate(p.id)} carregando={apagar.isPending} />}
        </Cartao>
      ))}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  rotulo: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave, textTransform: 'uppercase', letterSpacing: 0.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: raio.pilula, backgroundColor: cores.primariaClara },
  chipAtivo: { backgroundColor: cores.primaria },
  textoChip: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 14 },
});
