import { lerLetra, transporAcorde, type Letra, type Trecho } from '@mgb/contratos';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Texto } from '../componentes';
import { cores, espaco, fontes } from '../tema';
import { semitons } from '../tom';
import { Acao } from './campos-musica';

/** Letra com os acordes em cima da sílaba, já no tom pedido. A linha quebra entre palavras, então serve em tela pequena. */
export function FolhaLetra({ letra, tom }: { letra: Pick<Letra, 'conteudo' | 'tom'>; tom: string | null }) {
  const [cifra, setCifra] = useState(true);
  const linhas = useMemo(() => lerLetra(letra.conteudo ?? ''), [letra.conteudo]);
  const mover = semitons(letra.tom, tom);
  const chegada = mover === null ? letra.tom : tom;
  const temAcorde = linhas.some((l) => l.tipo === 'verso' && l.palavras.some((p) => p.some((t) => t.acorde)));
  return (
    <View style={estilos.folha}>
      {temAcorde && (
        <View style={estilos.topo}>
          <View style={{ flex: 1 }}><Texto suave>{!cifra ? 'Só a letra' : chegada ? `Cifra em ${chegada}` : 'Cifra como foi escrita, sem tom informado'}</Texto></View>
          <Acao titulo={cifra ? 'Só a letra' : 'Com cifra'} aoTocar={() => setCifra((c) => !c)} />
        </View>
      )}
      {linhas.map((l, n) => {
        if (l.tipo === 'vazia') return <View key={n} style={estilos.vazia} />;
        if (l.tipo === 'secao') return <Text key={n} style={estilos.secao}>{l.nome}</Text>;
        const comAcorde = cifra && l.palavras.some((p) => p.some((t) => t.acorde));
        if (!cifra && l.palavras.every((p) => p.every((t) => !t.texto.trim()))) return null;
        return (
          <View key={n} style={estilos.linha}>
            {l.palavras.map((p, i) => (
              <View key={i} style={estilos.palavra}>
                {p.map((t, k) => <Pedaco key={k} trecho={t} comAcorde={comAcorde} mover={mover ?? 0} chegada={chegada} />)}
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

function Pedaco({ trecho: t, comAcorde, mover, chegada }: { trecho: Trecho; comAcorde: boolean; mover: number; chegada: string | null }) {
  return (
    <View>
      {comAcorde && <Text style={estilos.acorde}>{t.acorde ? transporAcorde(t.acorde, mover, chegada) : ' '}</Text>}
      {/* Espaço comum some no fim do bloco; o que não quebra mantém a distância entre as palavras. */}
      <Text style={estilos.letra}>{t.texto.replaceAll(' ', '\u00a0')}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  folha: { gap: 2 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, marginBottom: espaco.p },
  vazia: { height: 12 },
  secao: { fontFamily: fontes.titulo, fontSize: 15, color: cores.primariaTexto, marginTop: espaco.p },
  linha: { flexDirection: 'row', flexWrap: 'wrap' },
  palavra: { flexDirection: 'row' },
  acorde: { fontFamily: fontes.textoForte, fontSize: 14, lineHeight: 20, color: cores.primariaTexto, paddingRight: 5 },
  letra: { fontFamily: fontes.texto, fontSize: 17, lineHeight: 25, color: cores.texto },
});
