import { tr } from '@/lib/idioma';
import { ehAcorde, lerLetra, transporAcorde, type Letra, type Trecho } from '@mgb/contratos';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Texto } from '../componentes';
import { cores, espaco, fontes } from '../tema';
import { lerTom, semitons } from '../tom';
import { acordesDaLetra } from './acordes-da-letra';
import { AcordesDaMusica } from './acordes-da-musica';
import { Acao, Fila } from './campos-musica';
import { acordeEmGrau } from './cifra-em-graus';
import { useGraus } from './usar-graus';
import { VerAcorde } from './ver-acorde';

/** Letra com os acordes em cima da sílaba, já no tom pedido. A linha quebra entre palavras, então serve em tela pequena. */
export function FolhaLetra({ letra, tom, escala = 1, destaque, aoDestacar, mudo, ver }: {
  letra: Pick<Letra, 'conteudo' | 'tom'>; tom: string | null;
  /** Aumenta a letra para ler de longe, no pedestal. */
  escala?: number;
  /** Fileiras (linhas de `lerLetra`) que estão sendo cantadas agora. */
  destaque?: number[];
  /** Altura da primeira fileira em destaque dentro da folha, para a tela rolar até ela. */
  aoDestacar?: (y: number) => void;
  /** No meio do culto, o acorde aberto não faz som. */
  mudo?: boolean;
  /** Quem usa a folha já escolheu o que mostrar: os botões de esconder a cifra somem. */
  ver?: 'letra' | 'cifra' | 'acordes';
}) {
  const alturas = useRef(new Map<number, number>());
  const primeira = destaque?.[0];
  const avisar = useRef(aoDestacar);
  useEffect(() => { avisar.current = aoDestacar; });
  useEffect(() => {
    const y = primeira === undefined ? undefined : alturas.current.get(primeira);
    if (y !== undefined) avisar.current?.(y);
  }, [primeira]);
  const [comCifra, setCifra] = useState(true);
  const cifra = ver ? ver !== 'letra' : comCifra;
  const soAcordes = ver === 'acordes';
  const [aberto, setAberto] = useState<string | null>(null);
  const linhas = useMemo(() => lerLetra(letra.conteudo ?? ''), [letra.conteudo]);
  const mover = semitons(letra.tom, tom);
  const chegada = mover === null ? letra.tom : tom;
  // Sem o tom não há grau: a cifra fica em acordes.
  const temGraus = !!lerTom(chegada ?? '');
  const [querGraus, setQuerGraus] = useGraus();
  const graus = temGraus && querGraus;
  const [todos, setTodos] = useState(false);
  const temAcorde = linhas.some((l) => l.tipo === 'verso' && l.palavras.some((p) => p.some((t) => t.acorde)));
  return (
    <View style={estilos.folha}>
      {temAcorde && ver !== 'letra' && (
        <View style={estilos.topo}>
          <View style={{ flex: 1 }}><Texto suave>{!cifra ? tr('Só a letra') : tr('{0}. Toque num acorde para ver como se faz.', graus ? tr('Cifra em graus, no tom {0}', chegada) : chegada ? tr('Cifra em {0}', chegada) : tr('Cifra como foi escrita, sem tom informado'))}</Texto></View>
          <View style={estilos.botoes}>
            {cifra && temGraus && <Acao titulo={graus ? tr('Em acordes') : tr('Em graus')} aoTocar={() => setQuerGraus(!graus)} />}
            {!ver && <Acao titulo={cifra ? tr('Só a letra') : tr('Com cifra')} aoTocar={() => setCifra((c) => !c)} />}
          </View>
        </View>
      )}
      {/* No meio do culto a tela fica só com a cifra. */}
      {temAcorde && cifra && !mudo && <Fila><Acao titulo={todos ? tr('Fechar os acordes') : tr('Ver todos os acordes')} aoTocar={() => setTodos((t) => !t)} /></Fila>}
      {temAcorde && cifra && !mudo && todos && <AcordesDaMusica acordes={acordesDaLetra(letra, tom)} aoAbrir={setAberto} />}
      {linhas.map((l, n) => {
        if (l.tipo === 'vazia') return <View key={n} style={estilos.vazia} />;
        if (l.tipo === 'secao') return <Text key={n} style={estilos.secao}>{l.nome}</Text>;
        const comAcorde = cifra && l.palavras.some((p) => p.some((t) => t.acorde));
        if (soAcordes && !comAcorde) return null;
        if (!cifra && l.palavras.every((p) => p.every((t) => !t.texto.trim()))) return null;
        return (
          <View key={n} aria-current={destaque?.includes(n) || undefined} style={[estilos.linha, destaque?.includes(n) && estilos.agora]}
            onLayout={(e) => { const { y } = e.nativeEvent.layout; if (alturas.current.get(n) === y) return; alturas.current.set(n, y); if (n === primeira) avisar.current?.(y); }}>
            {l.palavras.map((p, i) => (
              <View key={i} style={estilos.palavra}>
                {(soAcordes ? p.filter((t) => t.acorde) : p).map((t, k) => <Pedaco key={k} trecho={t} semLetra={soAcordes} comAcorde={comAcorde} mover={mover ?? 0} chegada={chegada} graus={graus} escala={escala} aoAbrir={setAberto} />)}
              </View>
            ))}
          </View>
        );
      })}
      {aberto && <VerAcorde key={aberto} acorde={aberto} mudo={mudo} aoFechar={() => setAberto(null)} />}
    </View>
  );
}

function Pedaco({ trecho: t, semLetra, comAcorde, mover, chegada, graus, escala, aoAbrir }: {
  trecho: Trecho; semLetra: boolean; comAcorde: boolean; mover: number; chegada: string | null; graus: boolean; escala: number; aoAbrir: (acorde: string) => void;
}) {
  const acorde = t.acorde && transporAcorde(t.acorde, mover, chegada);
  const escrito = acorde && graus ? acordeEmGrau(acorde, chegada) : acorde;
  const abre = acorde && ehAcorde(acorde) ? { onPress: () => aoAbrir(acorde), accessibilityRole: 'button' as const, accessibilityLabel: tr('Ver o acorde {0}', acorde) } : {};
  return (
    <View>
      {comAcorde && <Text {...abre} style={[estilos.acorde, escala !== 1 && { fontSize: 14 * escala, lineHeight: 20 * escala }, semLetra && { fontSize: 20 * escala, lineHeight: 30 * escala, paddingRight: 16 }]}>{escrito || ' '}</Text>}
      {/* Espaço comum some no fim do bloco; o que não quebra mantém a distância entre as palavras. */}
      {!semLetra && <Text style={[estilos.letra, escala !== 1 && { fontSize: 17 * escala, lineHeight: 25 * escala }]}>{t.texto.replaceAll(' ', '\u00a0')}</Text>}
    </View>
  );
}

const estilos = StyleSheet.create({
  folha: { gap: 2 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, marginBottom: espaco.p },
  botoes: { gap: espaco.p, alignItems: 'flex-end' },
  vazia: { height: 12 },
  secao: { fontFamily: fontes.titulo, fontSize: 15, color: cores.primariaTexto, marginTop: espaco.p },
  linha: { flexDirection: 'row', flexWrap: 'wrap', borderLeftWidth: 4, borderLeftColor: 'transparent', paddingLeft: 6, marginLeft: -10 },
  agora: { borderLeftColor: cores.primaria, backgroundColor: cores.primariaFundo },
  palavra: { flexDirection: 'row' },
  acorde: { fontFamily: fontes.textoForte, fontSize: 14, lineHeight: 20, color: cores.primariaTexto, paddingRight: 5 },
  letra: { fontFamily: fontes.texto, fontSize: 17, lineHeight: 25, color: cores.texto },
});
