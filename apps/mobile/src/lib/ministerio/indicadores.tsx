import { tr } from '@/lib/idioma';
import type { MesIndicador } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Cartao, Texto } from '../componentes';
import { cores, espaco, fontes, raio } from '../tema';

const MESES = [tr('jan'), tr('fev'), tr('mar'), tr('abr'), tr('mai'), tr('jun'), tr('jul'), tr('ago'), tr('set'), tr('out'), tr('nov'), tr('dez')];
const nomeCurto = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1] ?? mes;

/** "4 encontros · 92% confirmadas · 88% presença · vagas 100% · nota 2,7" */
export function linhaDoMes(m: MesIndicador): string {
  const partes = [`${m.encontros} ${m.encontros === 1 ? 'encontro' : 'encontros'}`];
  if (m.confirmadas !== null) partes.push(`${m.confirmadas}% confirmadas`);
  if (m.recusas) partes.push(`${m.recusas} ${m.recusas === 1 ? 'recusa' : 'recusas'}`);
  if (m.presenca !== null) partes.push(tr('{0}% presença', m.presenca));
  if (m.vagasCompletas !== null) partes.push(tr('vagas {0}%', m.vagasCompletas));
  if (m.nota !== null) partes.push(tr('nota {0}', String(m.nota).replace('.', ',')));
  return partes.join(' · ');
}

/** Para a liderança, na página do ministério: como a escala anda nos últimos meses. Some sem encontro nenhum. */
export function IndicadoresDoMinisterio({ ministerioId, igrejaId, token }: { ministerioId: string; igrejaId: string; token: string }) {
  const q = useQuery({ queryKey: ['indicadores', igrejaId, ministerioId], queryFn: () => api.indicadoresMinisterio(token, igrejaId, ministerioId) });
  const meses = q.data?.meses.filter((m) => m.encontros > 0) ?? [];
  if (meses.length === 0) return null;
  return (
    <Cartao titulo={tr('Como a escala anda')}>
      {q.data!.destaques.map((d) => <Texto key={d} forte>{d}</Texto>)}
      {meses.map((m) => (
        <View key={m.mes} style={estilos.linha}>
          <Text style={estilos.mes}>{nomeCurto(m.mes)}</Text>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={estilos.trilho} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={[estilos.barra, { width: `${m.confirmadas ?? 0}%` }]} />
            </View>
            <Texto suave>{linhaDoMes(m)}</Texto>
          </View>
        </View>
      ))}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4 },
  mes: { width: 36, fontFamily: fontes.titulo, color: cores.texto, fontSize: 15 },
  trilho: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.neutroSuave, overflow: 'hidden' },
  barra: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.primaria },
});
