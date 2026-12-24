import { LOCALE, tr } from '@/lib/idioma';
import { NOMES_MOTIVO, type Culto } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';

const DURACOES = ['60', '90', '120'] as const;

/** Na página do ensaio: quanto tempo dar a cada música, conforme a equipe já conhece ou não. */
export function PlanoDeEnsaio({ culto, igrejaId, token }: { culto: Culto; igrejaId: string; token: string }) {
  const [minutos, setMinutos] = useState<(typeof DURACOES)[number]>('90');
  const q = useQuery({ queryKey: ['plano-ensaio', culto.id, minutos], queryFn: () => api.planoEnsaio(token, igrejaId, culto.id, Number(minutos)) });
  if (culto.tipo !== 'ensaio' && !culto.repertorio.length) return null;
  const alvoOutro = q.data?.alvo && q.data.alvo.cultoId !== culto.id;
  return (
    <Cartao titulo={tr('Plano de ensaio')}>
      <Pilulas opcoes={DURACOES.map((d) => ({ valor: d, rotulo: tr('{0} min', d) }))} valor={minutos} aoEscolher={setMinutos} />
      {q.data && !q.data.alvo && <Texto suave>{tr('Monte o repertório deste ensaio ou do próximo culto do ministério para ver o plano.')}</Texto>}
      {alvoOutro && (
        <Texto suave>{tr('Repertório do {0}.', new Date(q.data!.alvo!.data).toLocaleDateString(LOCALE, { weekday: 'long', day: '2-digit', month: '2-digit' }))}</Texto>
      )}
      {q.data?.itens.map((i) => (
        <View key={i.musicaId} style={estilos.linha}>
          <Text style={estilos.min}>{`${i.minutos}′`}</Text>
          <View style={{ flex: 1, gap: 2 }}>
            <Texto forte>{`${i.ordem}. ${i.titulo}${i.tom ? ` (${i.tom})` : ''}`}</Texto>
            <Texto suave>{i.vezes ? tr('{0} · tocada {1}x no último ano', NOMES_MOTIVO[i.motivo], i.vezes) : NOMES_MOTIVO[i.motivo]}</Texto>
          </View>
          {i.motivo === 'nova' && <Etiqueta tom="ambar">{tr('nova')}</Etiqueta>}
        </View>
      ))}
      {!!q.data?.passagemFinalMin && (
        <View style={estilos.linha}>
          <Text style={estilos.min}>{`${q.data.passagemFinalMin}′`}</Text>
          <View style={{ flex: 1 }}><Texto forte>{tr('Passar tudo na ordem do culto')}</Texto></View>
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4 },
  min: { width: 40, fontFamily: fontes.titulo, fontSize: 18, color: cores.primariaTexto, textAlign: 'right' },
});
