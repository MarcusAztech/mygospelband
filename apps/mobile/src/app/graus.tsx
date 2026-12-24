import { tr } from '@/lib/idioma';
import type { GrauDoTom, MusicaEmGraus, TeoriaEmGraus } from '@mgb/contratos';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { AcordeAndando } from '@/lib/ensino/acorde-andando';
import { atrasoDoSom } from '@/lib/ensino/atraso-do-som';
import { acendem, emSequencia, explicarGrau, falar, montarPerguntas, PAPEIS } from '@/lib/ensino/graus';
import { DepoisDaPratica, useGuardarPratica } from '@/lib/ensino/pratica-livre';
import { tocarAcordes } from '@/lib/ensino/som';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { SeletorTom } from '@/lib/seletor-tom';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';
import { pressionado } from '@/lib/acessivel';

type Tocar = (acordes: { acorde: string; notas: number[] }[]) => void;
type Onde = 'tom' | 'musicas';

/** Acordes em graus: explorar um tom, ouvir caminhos, ver as músicas da igreja e praticar. */
export default function TelaGraus() {
  const router = useRouter();
  const { token } = useSessao();
  const { musicaId, cultoId } = useLocalSearchParams<{ musicaId?: string; cultoId?: string }>();
  const [tom, setTom] = useState('');
  const [semSom, setSemSom] = useState(false);
  const parar = useRef<(() => void) | null>(null);
  const luzes = useRef<ReturnType<typeof setTimeout>[]>([]);
  // O último acorde que soou, e em que cartão: o desenho dele fica ali.
  const [soou, setSoou] = useState<Partial<Record<Onde, string>>>({});
  useEffect(() => () => { parar.current?.(); luzes.current.forEach(clearTimeout); }, []);
  const tocar = useCallback((onde: Onde): Tocar => (acordes) => {
    parar.current?.();
    luzes.current.forEach(clearTimeout);
    parar.current = tocarAcordes(emSequencia(acordes));
    setSemSom(!parar.current);
    // Sem som, o caminho inteiro não anda: fica o primeiro.
    const passos = parar.current ? acendem(acordes) : acendem(acordes.slice(0, 1));
    luzes.current = passos.map(({ acorde, em }) => setTimeout(() => setSoou((antes) => ({ ...antes, [onde]: acorde })), em * 1000 + (em ? atrasoDoSom() : 0)));
  }, []);
  const trocarTom = (novo: string) => { luzes.current.forEach(clearTimeout); parar.current?.(); setSoou({}); setTom(novo); };
  const teoria = useQuery({
    queryKey: ['graus', token, tom, musicaId, cultoId], queryFn: () => api.graus(token!, tom || undefined, { musicaId, cultoId }), enabled: !!token, placeholderData: keepPreviousData,
  });

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Acordes em graus'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Acordes em graus')}>
          <Texto>{tr('Entre com seu e-mail para ver as músicas da sua igreja em graus.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && teoria.isPending && <ActivityIndicator />}
      {teoria.isError && (
        <>
          <Aviso>{tr('Não consegui carregar os graus. {0}', teoria.error.message)}</Aviso>
          <Botao titulo={tr('Tentar de novo')} onPress={() => teoria.refetch()} />
        </>
      )}
      {teoria.data && (
        <>
          <TicoDiz humor="sorrindo">{tr('O grau diz a distância até a casa. Quem pensa em graus troca de tom sem decorar tudo de novo.')}</TicoDiz>
          {semSom && <Aviso>{tr('Este aparelho não toca o som aqui. Abra o app no navegador para ouvir os acordes.')}</Aviso>}
          <CartaoTom key={teoria.data.tom} teoria={teoria.data} tocar={tocar('tom')} soou={soou.tom} aoMudar={trocarTom} />
          <CartaoMusicas musicas={teoria.data.musicas} tom={teoria.data.tom} tocar={tocar('musicas')} soou={soou.musicas} />
          <Pratica key={`pratica-${teoria.data.tom}`} tom={teoria.data.tom} graus={teoria.data.graus} />
        </>
      )}
    </Tela>
  );
}

const COR_DO_PAPEL = { repouso: cores.certo, preparacao: cores.primaria, tensao: cores.alerta };

function CartaoTom({ teoria: { tom, graus, caminhos }, tocar, soou, aoMudar }: { teoria: TeoriaEmGraus; tocar: Tocar; soou?: string; aoMudar: (tom: string) => void }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(1);
  const atual = graus[aberto - 1]!;
  return (
    <Cartao titulo={tr('Os sete acordes de {0}', tom)}>
      <Texto suave>{tr('Toque no tom para trocar:')}</Texto>
      <SeletorTom valor={tom} aoMudar={aoMudar} />
      <Texto suave>{tr('Maiúsculo é maior, minúsculo é menor, ° é diminuto. Toque para ouvir.')}</Texto>
      <View style={estilos.grade}>
        {graus.map((g) => (
          <Pressable key={g.numero} accessibilityRole="button" accessibilityLabel={`${falar(g)}, ${PAPEIS[g.papel]}`} {...pressionado(g.numero === aberto)}
            onPress={() => { setAberto(g.numero); tocar([g]); }}
            style={({ pressed }) => [estilos.grau, g.numero === aberto && estilos.grauAberto, pressed && { opacity: 0.7 }]}>
            <Text style={estilos.romano}>{g.romano}</Text>
            <Text style={estilos.acorde}>{g.acorde}</Text>
            <View style={[estilos.faixa, { backgroundColor: COR_DO_PAPEL[g.papel] }]} />
            <Text style={estilos.papel}>{PAPEIS[g.papel]}</Text>
          </Pressable>
        ))}
      </View>
      <View accessibilityLiveRegion="polite"><Texto forte>{explicarGrau(atual, tom)}</Texto></View>
      {soou !== undefined && soou !== atual.acorde && <Texto forte>{tr('Agora: {0}', soou)}</Texto>}
      <AcordeAndando acorde={soou ?? atual.acorde} tocando={false} />
      <Texto>{tr('Caminhos que aparecem em muitas músicas:')}</Texto>
      {caminhos.map((c) => {
        const passos = c.map((n) => graus[n - 1]!);
        return (
          <View key={c.join()} style={{ gap: 4 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Ouvir {0}', passos.map((g) => g.acorde).join(', '))}
              onPress={() => tocar(passos)} style={({ pressed }) => [estilos.caminho, pressed && { opacity: 0.7 }]}>
              <Text style={estilos.romano}>{passos.map((g) => g.romano).join(' · ')}</Text>
              <Text style={estilos.acorde}>{passos.map((g) => g.acorde).join('  ')}</Text>
            </Pressable>
            <Fila>
              <Acao titulo={tr('Tocar com a banda')} rotulo={tr('Tocar {0} com a banda', passos.map((g) => g.acorde).join(', '))}
                aoTocar={() => router.push({ pathname: '/acordes', params: { modo: 'tocar', acordes: passos.map((g) => g.acorde).join(' ') } })} />
            </Fila>
          </View>
        );
      })}
    </Cartao>
  );
}

function CartaoMusicas({ musicas, tom, tocar, soou }: { musicas: MusicaEmGraus[]; tom: string; tocar: Tocar; soou?: string }) {
  const [qual, setQual] = useState(0);
  const musica = musicas[qual];
  if (!musica) {
    return (
      <Cartao titulo={tr('Nas músicas da igreja')}>
        <Texto>{tr('Quando um culto tiver música com cifra salva, ela aparece aqui escrita em graus.')}</Texto>
      </Cartao>
    );
  }
  const temDeFora = musica.partes.some((p) => p.acordes.some((a) => !a.doTom));
  return (
    <Cartao titulo={tr('Nas músicas da igreja')}>
      <View style={estilos.grade}>
        {musicas.map((m, i) => (
          <Pressable key={i} accessibilityRole="button" {...pressionado(i === qual)} onPress={() => setQual(i)}
            style={[estilos.musica, i === qual && estilos.grauAberto]}>
            <Text style={estilos.titulo}>{m.titulo}</Text>
          </Pressable>
        ))}
      </View>
      <Texto suave>
        {musica.tom === tom ? tr('Em {0}. Troque o tom acima: os acordes mudam e os graus ficam.', tom) : tr('Em {0}, o tom do culto. Para trocar, escolha um tom {1} acima.', musica.tom, musica.tom.endsWith('m') ? tr('menor') : tr('maior'))}
      </Texto>
      {musica.partes.map((p, i) => (
        <View key={i} style={{ gap: espaco.p }}>
          <View style={estilos.linhaParte}>
            <Texto forte>{p.parte ?? tr('Música')}</Texto>
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Ouvir {0}', p.parte ?? tr('a música'))} onPress={() => tocar(p.acordes)} style={estilos.ouvir}>
              <Text style={estilos.textoOuvir}>{tr('Ouvir')}</Text>
            </Pressable>
          </View>
          <View style={estilos.grade}>
            {p.acordes.map((a, j) => (
              <Pressable key={j} accessibilityRole="button" accessibilityLabel={tr('Ouvir {0}{1}', a.acorde, a.doTom ? '' : tr(', de fora do tom'))} onPress={() => tocar([a])}
                style={({ pressed }) => [estilos.chip, !a.doTom && estilos.deFora, pressed && { opacity: 0.7 }]}>
                <Text style={estilos.romano}>{a.romano}</Text>
                <Text style={estilos.acorde}>{a.acorde}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
      {soou !== undefined && (
        <>
          <Texto forte>{tr('Agora: {0}', soou)}</Texto>
          <AcordeAndando acorde={soou} tocando={false} />
        </>
      )}
      {temDeFora && <Texto suave>{tr('Borda tracejada: acorde de fora dos sete do tom. É comum e dá cor à música.')}</Texto>}
    </Cartao>
  );
}

function Pratica({ tom, graus }: { tom: string; graus: GrauDoTom[] }) {
  const [perguntas, setPerguntas] = useState(() => montarPerguntas(tom, graus));
  const [respostas, setRespostas] = useState<number[]>([]);
  const [etapa, setEtapa] = useState(0);
  const guardar = useGuardarPratica('graus');
  const p = perguntas[etapa];
  const certas = perguntas.filter((x, i) => x.certa === respostas[i]).length;
  const avancar = () => {
    if (etapa + 1 === perguntas.length) guardar.mutate(Math.round((certas / perguntas.length) * 100));
    setEtapa(etapa + 1);
  };
  if (!p) {
    return (
      <Cartao titulo={tr('Pratique')}>
        <Texto forte>{tr('Você acertou {0} de {1} em {2}.', certas, perguntas.length, tom)}</Texto>
        <Texto>{certas === perguntas.length ? tr('Agora troque de tom e tente de novo.') : tr('Olhe os sete acordes lá em cima e faça mais uma vez.')}</Texto>
        <DepoisDaPratica tipo="graus" guardar={guardar} />
        <Botao secundario titulo={tr('Fazer de novo')} desabilitado={guardar.isPending} onPress={() => { setPerguntas(montarPerguntas(tom, graus)); setRespostas([]); setEtapa(0); }} />
      </Cartao>
    );
  }
  const resposta = respostas[etapa];
  return (
    <Cartao titulo={tr('Pratique: {0} de {1}', etapa + 1, perguntas.length)}>
      <Texto forte>{p.pergunta}</Texto>
      <View style={estilos.grade}>
        {p.opcoes.map((o, i) => {
          const sinal = resposta === undefined ? null : i === p.certa ? 'certa' : i === resposta ? 'errada' : null;
          return (
            <Pressable key={o} accessibilityRole="button" disabled={resposta !== undefined} accessibilityLabel={`${o}${sinal === 'certa' ? tr(', a certa') : sinal ? tr(', a sua resposta, errada') : ''}`}
              onPress={() => setRespostas([...respostas, i])} style={({ pressed }) => [estilos.opcao, sinal && estilos[sinal], pressed && { opacity: 0.7 }]}>
              <Text style={estilos.romano}>{`${sinal === 'certa' ? '✓ ' : sinal ? '✕ ' : ''}${o}`}</Text>
            </Pressable>
          );
        })}
      </View>
      {resposta !== undefined && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Texto forte>{resposta === p.certa ? tr('Isso!') : tr('Quase. Era {0}.', p.opcoes[p.certa])}</Texto>
          <Botao titulo={etapa + 1 < perguntas.length ? tr('Próxima') : tr('Ver resultado')} onPress={avancar} />
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  grau: { width: 88, padding: 8, gap: 2, alignItems: 'center', borderRadius: 14, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  grauAberto: { borderColor: cores.primaria, backgroundColor: cores.primariaFundo },
  // A fonte de título junta demais o I e o V.
  romano: { fontFamily: fontes.textoForte, fontSize: 18, letterSpacing: 1, color: cores.texto },
  acorde: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.textoSuave },
  papel: { fontFamily: fontes.textoMedio, fontSize: 11, color: cores.textoSuave },
  faixa: { alignSelf: 'stretch', height: 4, borderRadius: 2, marginTop: 4 },
  caminho: { minHeight: 52, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 14, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  musica: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: raio.pilula, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  titulo: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.texto },
  linhaParte: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espaco.p },
  ouvir: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  textoOuvir: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.primariaTexto },
  chip: { minWidth: 56, minHeight: 48, paddingHorizontal: 10, paddingVertical: 4, alignItems: 'center', borderRadius: 12, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  deFora: { borderStyle: 'dashed', borderColor: cores.primaria },
  opcao: { minWidth: 88, minHeight: 52, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', borderRadius: raio.pilula, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  certa: { borderColor: cores.certo },
  errada: { borderColor: cores.alerta },
});
