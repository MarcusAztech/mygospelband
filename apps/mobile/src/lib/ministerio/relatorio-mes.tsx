import { tr } from '@/lib/idioma';
import { mesDe, nomeDoMes } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { api, baixarTexto } from '../api';
import { Cartao, Texto } from '../componentes';
import { cores, espaco, fontes, raio } from '../tema';

/** Mês anterior a AAAA-MM. */
export const mesAnterior = (mes: string) => {
  const [a, m] = mes.split('-').map(Number) as [number, number];
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
};

/** Relatório do mês na aba Cuidar: este mês ou o anterior, com frases prontas para mandar à equipe e planilha no navegador. */
export function RelatorioDoMes({ igrejaId, ministerioId, token }: { igrejaId: string; ministerioId: string; token: string }) {
  const atual = mesDe(new Date());
  const [mes, setMes] = useState(atual);
  const q = useQuery({ queryKey: ['relatorio-mes', ministerioId, mes], queryFn: () => api.relatorioDoMes(token, igrejaId, ministerioId, mes) });
  const opcoes = [atual, mesAnterior(atual)];
  const texto = q.data ? `${tr('{0} em {1}', q.data.ministerio, nomeDoMes(mes, true))}\n\n${q.data.frases.map((f) => `• ${f}`).join('\n')}` : '';
  return (
    <Cartao titulo={tr('📊 Relatório do mês')}>
      <View style={{ flexDirection: 'row', gap: espaco.p, flexWrap: 'wrap' }}>
        {opcoes.map((m) => (
          <Pressable key={m} accessibilityRole="radio" aria-checked={mes === m} onPress={() => setMes(m)} style={[estilos.chip, mes === m && estilos.chipAtivo]}>
            <Text style={estilos.chipTexto}>{nomeDoMes(m)}</Text>
          </Pressable>
        ))}
      </View>
      {q.isError && <Texto suave>{tr('Não consegui montar o relatório agora.')}</Texto>}
      {q.data && (
        <View style={estilos.caixa}>
          {q.data.frases.map((f) => <Text key={f} style={estilos.frase}>{`• ${f}`}</Text>)}
        </View>
      )}
      {q.data && (
        <View style={{ flexDirection: 'row', gap: espaco.m, flexWrap: 'wrap' }}>
          <Pressable accessibilityRole="button" onPress={() => void Share.share({ message: texto })} style={estilos.acao}>
            <Text style={estilos.link}>{tr('Mandar para a equipe')}</Text>
          </Pressable>
          {Platform.OS === 'web' && (
            <Pressable accessibilityRole="button" onPress={() => void baixar(token, igrejaId, ministerioId, mes)} style={estilos.acao}>
              <Text style={estilos.link}>{tr('Baixar planilha')}</Text>
            </Pressable>
          )}
        </View>
      )}
    </Cartao>
  );
}

async function baixar(token: string, igrejaId: string, ministerioId: string, mes: string) {
  const csv = await baixarTexto(token, `/v1/igrejas/${igrejaId}/ministerios/${ministerioId}/relatorio-mes/planilha?mes=${mes}`);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `relatorio-${mes}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

const estilos = StyleSheet.create({
  caixa: { gap: espaco.pp, padding: espaco.p, borderRadius: raio.campo, backgroundColor: cores.neutroSuave },
  frase: { fontFamily: fontes.texto, color: cores.texto, fontSize: 15, lineHeight: 21 },
  acao: { minHeight: 44, justifyContent: 'center' },
  link: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
  chip: { minHeight: 44, paddingHorizontal: espaco.m, borderRadius: raio.pilula, justifyContent: 'center', backgroundColor: cores.neutroSuave },
  chipAtivo: { backgroundColor: cores.primariaFundo },
  chipTexto: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 14 },
});
