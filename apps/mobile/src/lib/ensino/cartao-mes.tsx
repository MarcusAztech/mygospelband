import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { pressionado } from '../acessivel';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { useSessao } from '../sessao';
import { cores, espaco, fontes, raio } from '../tema';
import { casasDoMes, fraseDaComparacao, fraseDoMes, hojeEmBrasilia, linhaDaPratica, mesAoLado, nomeDoDia, nomeDoMes } from './mes-de-pratica';

const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const TIPOS = [['aulas', 'Aulas'], ['musicas', 'Músicas'], ['rapidos', 'Treinos rápidos']] as const;

/** Em Minha prática: o mês inteiro, com os minutos de cada dia. */
export function CartaoMes() {
  const { token } = useSessao();
  const hoje = hojeEmBrasilia();
  const [mes, setMes] = useState(hoje.slice(0, 7));
  const [aberto, setAberto] = useState<string | null>(null);
  const mudarMes = (passo: number) => { setAberto(null); setMes(mesAoLado(mes, passo)); };
  const dados = useQuery({ queryKey: ['mes-de-pratica', token, mes], queryFn: () => api.mesDePratica(token!, mes), enabled: !!token, placeholderData: keepPreviousData });
  const m = dados.data;
  if (!token) return null;
  const comparacao = m && fraseDaComparacao(m, hoje);
  return (
    <Cartao titulo="Mês a mês">
      <View style={estilos.cabecalho}>
        <Seta rotulo="Mês anterior" sinal="‹" parada={!m?.primeiroMes || mes <= m.primeiroMes} aoTocar={() => mudarMes(-1)} />
        <Text style={estilos.mes} accessibilityLiveRegion="polite">{nomeDoMes(mes)}</Text>
        <Seta rotulo="Próximo mês" sinal="›" parada={mes >= hoje.slice(0, 7)} aoTocar={() => mudarMes(1)} />
      </View>
      {dados.isPending && <ActivityIndicator />}
      {dados.isError && (
        <>
          <Texto suave>{`Não consegui carregar este mês. ${dados.error.message}`}</Texto>
          <Botao secundario titulo="Tentar de novo" onPress={() => dados.refetch()} />
        </>
      )}
      {m && m.mes === mes && (
        <>
          <View style={estilos.grade}>
            {SEMANA.map((d, i) => <Text key={`s${i}`} style={estilos.semana}>{d}</Text>)}
            {casasDoMes(m).map((c, i) => {
              if (!c) return <View key={`v${i}`} style={estilos.casa} />;
              const dia = `${mes}-${String(c.dia).padStart(2, '0')}`;
              const cor = [estilos.dia, dia === hoje && estilos.hoje];
              if (!c.minutos) return <View key={dia} style={estilos.casa} accessible accessibilityLabel={`Dia ${c.dia}: sem prática`}><View style={cor}><Text style={estilos.numero}>{c.dia}</Text></View></View>;
              return (
                <Pressable key={dia} style={estilos.casa} accessibilityRole="button" accessibilityLabel={`Dia ${c.dia}: ${c.minutos} minutos`} {...pressionado(aberto === dia)} onPress={() => setAberto(aberto === dia ? null : dia)}>
                  <View style={[...cor, estilos.praticou, aberto === dia && estilos.aberto]}>
                    <Text style={[estilos.numero, estilos.numeroPraticou]}>{c.dia}</Text>
                    <Text style={estilos.minutos}>{`${c.minutos} min`}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          {aberto ? <DoDia dia={aberto} token={token} /> : m.dias.length > 0 && <Texto suave>Toque num dia para ver o que você treinou.</Texto>}
          <Texto forte>{fraseDoMes(m)}</Texto>
          {comparacao && <Texto>{comparacao}</Texto>}
          {m.dias.length > 0 && <Texto suave>{TIPOS.filter(([t]) => m.minutos[t]).map(([t, nome]) => `${nome}: ${m.minutos[t]} min`).join(' · ')}</Texto>}
        </>
      )}
    </Cartao>
  );
}

function DoDia({ dia, token }: { dia: string; token: string }) {
  const dados = useQuery({ queryKey: ['dia-de-pratica', token, dia], queryFn: () => api.diaDePratica(token, dia) });
  return (
    <View style={estilos.doDia} accessibilityLiveRegion="polite">
      <Texto forte>{nomeDoDia(dia)}</Texto>
      {dados.isPending && <ActivityIndicator />}
      {dados.isError && <Texto suave>{`Não consegui carregar este dia. ${dados.error.message}`}</Texto>}
      {dados.data?.itens.map(linhaDaPratica).map(({ nome, detalhe }, i) => (
        <View key={i}>
          <Texto>{nome}</Texto>
          <Texto suave>{detalhe}</Texto>
        </View>
      ))}
    </View>
  );
}

function Seta({ rotulo, sinal, parada, aoTocar }: { rotulo: string; sinal: string; parada: boolean; aoTocar: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={rotulo} disabled={parada} onPress={aoTocar} style={[estilos.seta, parada && { opacity: 0.3 }]}>
      <Text style={estilos.textoSeta}>{sinal}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seta: { width: 44, height: 44, borderRadius: raio.pilula, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.primariaClara },
  textoSeta: { fontFamily: fontes.tituloForte, fontSize: 22, color: cores.primariaTexto },
  mes: { fontFamily: fontes.titulo, fontSize: 17, color: cores.texto },
  grade: { flexDirection: 'row', flexWrap: 'wrap' },
  semana: { width: `${100 / 7}%`, textAlign: 'center', fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave, paddingVertical: espaco.pp },
  casa: { width: `${100 / 7}%`, padding: 2 },
  dia: { minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: raio.campo, borderWidth: 2, borderColor: 'transparent' },
  praticou: { backgroundColor: cores.primaria },
  hoje: { borderColor: cores.ambar },
  aberto: { borderColor: cores.texto },
  doDia: { gap: espaco.p, padding: espaco.m, borderRadius: raio.campo, backgroundColor: cores.primariaClara },
  numero: { fontFamily: fontes.texto, fontSize: 14, color: cores.textoSuave },
  numeroPraticou: { fontFamily: fontes.textoForte, color: cores.sobrePrimaria },
  minutos: { fontFamily: fontes.textoForte, fontSize: 10, color: cores.sobrePrimaria },
});
