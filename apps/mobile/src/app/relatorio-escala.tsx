import { tr, LOCALE } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { api, baixarTexto } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Avatar } from '@/lib/avatar';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { Pilulas } from '@/lib/pilulas';
import { PERIODOS, fraseDaPessoa, respostasDaPessoa, resumoDoTico, sobrecarregados } from '@/lib/relatorio-escala';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

type Periodo = (typeof PERIODOS)[number]['valor'];

const dataCurta = (iso: string) => new Date(iso).toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit' });

/** Quem tocou quanto: para a liderança equilibrar o rodízio. */
export default function TelaRelatorioEscala() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const [periodo, setPeriodo] = useState<Periodo>('90');
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId!), enabled: !!token && !!igrejaId && lider });
  const [ministerioId, setMinisterioId] = useState('todos');
  const doMinisterio = ministerioId === 'todos' ? null : ministerioId;
  const rel = useQuery({
    queryKey: ['relatorio-escala', igrejaId, periodo, doMinisterio],
    queryFn: () => api.relatorioEscala(token!, igrejaId!, Number(periodo), doMinisterio),
    enabled: !!token && !!igrejaId && lider,
  });
  const r = rel.data;
  const muito = r ? sobrecarregados(r) : new Set<string>();
  const maximo = Math.max(1, ...(r?.pessoas.map((p) => p.vezes) ?? [1]));
  const [erroArquivo, setErroArquivo] = useState<string | null>(null);
  /** Só no navegador: baixa a planilha que abre no Excel. */
  const baixar = async () => {
    setErroArquivo(null);
    try {
      const csv = await baixarTexto(token!, `/v1/igrejas/${igrejaId}/relatorio-escala/planilha?dias=${periodo}${doMinisterio ? `&ministerioId=${doMinisterio}` : ''}`);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      a.download = `quem-tocou-${periodo}-dias.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) { setErroArquivo((e as Error).message); }
  };

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Quem tocou quanto'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {!carregando && !lider ? (
        <TicoDiz>{tr('Esse relatório é só para a liderança.')}</TicoDiz>
      ) : (
        <>
          <Pilulas opcoes={[...PERIODOS]} valor={periodo} aoEscolher={setPeriodo} />
          {(ministerios.data?.itens.length ?? 0) > 1 && (
            <Pilulas opcoes={[{ valor: 'todos', rotulo: tr('Todos os ministérios') }, ...ministerios.data!.itens.map((m) => ({ valor: m.id, rotulo: m.nome }))]}
              valor={ministerioId} aoEscolher={setMinisterioId} />
          )}
          {rel.isError && <Texto>{rel.error.message}</Texto>}
          {r && <TicoDiz>{resumoDoTico(r)}</TicoDiz>}
          {r && r.pessoas.length > 0 && (
            <Cartao titulo={tr('Pessoas')}>
              {r.pessoas.map((p) => (
                <View key={p.membroId} style={estilos.linha}>
                  <Avatar nome={p.nome} pixel={p.avatar} tamanho={40} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={estilos.topo}>
                      <Text style={estilos.nome}>{p.nome}</Text>
                      {muito.has(p.membroId) && <Etiqueta tom="ambar">{tr('tocando demais')}</Etiqueta>}
                      {p.vezes === 0 && <Etiqueta tom="marca">{tr('chamar')}</Etiqueta>}
                    </View>
                    <View style={estilos.trilho}>
                      <View style={[estilos.barra, { width: `${(p.vezes / maximo) * 100}%` }]} />
                    </View>
                    <Text style={estilos.frase}>{fraseDaPessoa(p)}</Text>
                    {(respostasDaPessoa(p).length > 0 || p.ultima) && (
                      <Text style={estilos.meta}>
                        {[...respostasDaPessoa(p), p.ultima ? tr('última: {0}', dataCurta(p.ultima)) : null].filter(Boolean).join(' · ')}
                      </Text>
                    )}
                  </View>
                </View>
              ))}
            </Cartao>
          )}
          {r && r.funcoes.length > 0 && (
            <Cartao titulo={tr('Funções')}>
              <View style={estilos.funcoes}>
                {r.funcoes.map((f) => <Etiqueta key={f.funcao}>{`${tr(f.funcao)}: ${f.vezes}`}</Etiqueta>)}
              </View>
              {r.convidados > 0 && (
                <Texto suave>{tr('{0} com gente de fora.', r.convidados === 1 ? tr('1 vez') : tr('{0} vezes', r.convidados))}</Texto>
              )}
            </Cartao>
          )}
          {r && Platform.OS === 'web' && (
            <Botao secundario titulo={tr('📥 Baixar em planilha (Excel)')} onPress={() => void baixar()} />
          )}
          {erroArquivo && <Texto suave>{erroArquivo}</Texto>}
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'flex-start', gap: espaco.p },
  topo: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, flexWrap: 'wrap' },
  nome: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
  trilho: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.campoBorda, overflow: 'hidden' },
  barra: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.primaria },
  frase: { fontFamily: fontes.texto, fontSize: 14, color: cores.texto },
  meta: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave },
  funcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
});
