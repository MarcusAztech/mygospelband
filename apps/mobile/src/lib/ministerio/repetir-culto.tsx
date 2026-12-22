import type { Culto } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { paraIso } from '../datas';
import { partesDaData } from '../evento';
import { cores, espaco, fontes, raio } from '../tema';

const MOTIVOS = { ja_escalado: 'já estava', indisponivel: 'não pode na data', no_limite: 'chegou no limite do mês', em_outro_encontro: 'está em outro encontro perto' } as const;

export function Marcar({ rotulo, ligado, aoTrocar }: { rotulo: string; ligado: boolean; aoTrocar: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" aria-checked={ligado} onPress={aoTrocar} style={estilos.marcar}>
      <View style={[estilos.caixa, ligado && estilos.caixaLigada]}>{ligado && <Text style={estilos.visto}>✓</Text>}</View>
      <Text style={estilos.rotulo}>{rotulo}</Text>
    </Pressable>
  );
}

/**
 * Liderança: repetir este encontro em outra data, levando escala, repertório, roteiro e tarefas (cada um opcional).
 * ensaio: marca o ensaio deste encontro (3 dias antes por padrão, com a escala e o repertório).
 */
export function RepetirCulto({ culto, igrejaId, token, ensaio = false }: { culto: Culto; igrejaId: string; token: string; ensaio?: boolean }) {
  const router = useRouter();
  const cliente = useQueryClient();
  const semana = partesDaData(new Date(new Date(culto.data).getTime() + (ensaio ? -3 : 7) * 86_400_000).toISOString());
  const titulo = ensaio ? 'Marcar o ensaio' : 'Repetir em outra data';
  const [aberto, setAberto] = useState(false);
  const [data, setData] = useState(semana.data);
  const [hora, setHora] = useState(semana.hora);
  const [leva, setLeva] = useState({ escala: true, repertorio: true, roteiro: !ensaio, tarefas: !ensaio });
  const iso = paraIso(data, hora);
  const repetir = useMutation({
    mutationFn: () => api.duplicarCulto(token, igrejaId, culto.id, { data: iso!, ...leva, ...(ensaio ? { tipo: 'ensaio' as const } : {}) }),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] });
      void cliente.invalidateQueries({ queryKey: ['cultos-ministerio'] });
    },
  });
  if (!aberto) return <Botao secundario titulo={titulo} onPress={() => setAberto(true)} />;
  const r = repetir.data;
  return (
    <Cartao titulo={titulo}>
      {r ? (
        <>
          <Texto>{`Pronto! ${ensaio ? 'Ensaio marcado' : 'Encontro criado'} com ${r.escalados} ${r.escalados === 1 ? 'pessoa' : 'pessoas'} na escala, ${r.copiado.musicas} ${r.copiado.musicas === 1 ? 'música' : 'músicas'}, ${r.copiado.momentos} momentos no roteiro e ${r.copiado.tarefas} tarefas.`}</Texto>
          {r.pulados.map((p, i) => <Texto key={i} suave>{`${p.nome} (${p.funcao}) ficou de fora: ${MOTIVOS[p.motivo]}.`}</Texto>)}
          <Botao titulo={ensaio ? 'Abrir o ensaio' : 'Abrir o encontro novo'} onPress={() => router.push({ pathname: '/culto/[id]', params: { id: r.culto.id, igrejaId } })} />
        </>
      ) : (
        <>
          <View style={estilos.linha}>
            <View style={{ flex: 2, gap: 4 }}><Texto suave>Data</Texto><Campo value={data} onChangeText={setData} accessibilityLabel="Data" placeholder="27/12/2026" keyboardType="numbers-and-punctuation" /></View>
            <View style={{ flex: 1, gap: 4 }}><Texto suave>Hora</Texto><Campo value={hora} onChangeText={setHora} accessibilityLabel="Hora" placeholder="19:00" keyboardType="numbers-and-punctuation" /></View>
          </View>
          <Texto suave>Levar junto:</Texto>
          <Marcar rotulo="Escala (quem não pode na data fica de fora)" ligado={leva.escala} aoTrocar={() => setLeva({ ...leva, escala: !leva.escala })} />
          <Marcar rotulo="Repertório" ligado={leva.repertorio} aoTrocar={() => setLeva({ ...leva, repertorio: !leva.repertorio })} />
          <Marcar rotulo="Roteiro" ligado={leva.roteiro} aoTrocar={() => setLeva({ ...leva, roteiro: !leva.roteiro })} />
          <Marcar rotulo="Tarefas" ligado={leva.tarefas} aoTrocar={() => setLeva({ ...leva, tarefas: !leva.tarefas })} />
          {!iso && <Texto>Confira a data e a hora.</Texto>}
          {repetir.isError && <Texto>{repetir.error.message}</Texto>}
          <View style={estilos.linha}>
            <Botao titulo="Criar" onPress={() => repetir.mutate()} carregando={repetir.isPending} desabilitado={!iso} />
            <Botao secundario titulo="Fechar" onPress={() => setAberto(false)} />
          </View>
        </>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', gap: espaco.p, flexWrap: 'wrap' },
  marcar: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4 },
  caixa: { width: 24, height: 24, borderRadius: raio.campo / 3, borderWidth: 2, borderColor: cores.campoBorda, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao },
  caixaLigada: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  visto: { color: cores.sobrePrimaria, fontFamily: fontes.textoForte, fontSize: 14 },
  rotulo: { fontFamily: fontes.textoMedio, fontSize: 15, color: cores.texto, flex: 1 },
});
