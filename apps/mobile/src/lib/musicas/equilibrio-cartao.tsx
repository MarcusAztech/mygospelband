import type { Musica } from '@mgb/contratos';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Cartao, Texto } from '../componentes';
import { cores, espaco, fontes, raio } from '../tema';
import { Acao, Rotulo } from './campos-musica';
import { equilibrio, textoDaFatia, type Fatia } from './equilibrio';

const juntar = (t: string[]) => (t.length < 2 ? t.join('') : `${t.slice(0, -1).join(', ')} e ${t[t.length - 1]}`);

/** De que momento do culto e de que andamento a igreja tem muitas ou poucas músicas. */
export function EquilibrioDoRepertorio({ musicas, igrejaId }: { musicas: Musica[]; igrejaId: string }) {
  const router = useRouter();
  const e = useMemo(() => equilibrio(musicas), [musicas]);
  const [aberta, setAberta] = useState<string | null>(null);
  if (e.total === 0) return null;
  const linhas = (fatias: Fatia[]) => fatias.map((f) => (
    <View key={f.chave} style={{ gap: 4 }}>
      <Pressable accessibilityRole="button" aria-expanded={aberta === f.chave} accessibilityLabel={`${f.nome}: ${textoDaFatia(f)}`} style={estilos.linha}
        onPress={() => setAberta((a) => (a === f.chave ? null : f.chave))}>
        <Text style={estilos.nome}>{f.nome}</Text>
        <View style={estilos.trilho}><View style={[estilos.barra, { width: `${(f.musicas.length / e.total) * 100}%` }]} /></View>
        <Texto suave>{textoDaFatia(f)}</Texto>
      </Pressable>
      {aberta === f.chave && f.musicas.slice(0, 30).map((m) => (
        <Pressable key={m.id} accessibilityRole="link" accessibilityLabel={`Abrir ${m.titulo}`} style={estilos.musica}
          onPress={() => router.push({ pathname: '/musica/[id]', params: { id: m.id, igrejaId } })}>
          <Text style={estilos.titulo}>{m.titulo}</Text>
        </Pressable>
      ))}
      {aberta === f.chave && f.musicas.length > 30 && <Texto suave>{`E mais ${f.musicas.length - 30}.`}</Texto>}
    </View>
  ));
  return (
    <Cartao titulo="Equilíbrio do repertório">
      <Texto suave>{`Das ${e.total} que a igreja toca. A mesma música pode estar em mais de um momento. Toque para ver quais são.`}</Texto>
      {e.momentos.length > 0 && <Rotulo>Por momento do culto</Rotulo>}
      {linhas(e.momentos)}
      {e.momentos.length > 0 && e.semNenhuma.length > 0 && <Texto>{`Nenhuma marcada para ${juntar(e.semNenhuma)}.`}</Texto>}
      {e.semMomento > 0 && <Acao titulo={`Marcar o momento de ${e.semMomento === 1 ? '1 música' : `${e.semMomento} músicas`}`} aoTocar={() => router.push({ pathname: '/musicas-momentos', params: { igrejaId } })} />}
      {e.andamentos.length > 0 && <Rotulo>Por andamento</Rotulo>}
      {linhas(e.andamentos)}
      {e.semAndamento > 0 && <Texto suave>{e.semAndamento === 1 ? '1 música está sem andamento.' : `${e.semAndamento} músicas estão sem andamento.`}</Texto>}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { gap: 4, paddingVertical: 4, minHeight: 44 },
  nome: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
  trilho: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.campoBorda, overflow: 'hidden' },
  barra: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.primaria },
  musica: { minHeight: 36, justifyContent: 'center', paddingLeft: espaco.m },
  titulo: { fontFamily: fontes.textoMedio, fontSize: 15, color: cores.primariaTexto },
});
