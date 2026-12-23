import type { Exercicio } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { AcordeAndando } from '@/lib/ensino/acorde-andando';
import { useBatidaDaMusica } from '@/lib/ensino/batida-da-musica';
import { MapaAndando, useAndamento } from '@/lib/ensino/andamento';
import { acordeAgora, duracaoProvavel, duracoesPossiveis, montarBanda, type Desenho, type Duracao, type Musico, type Som } from '@/lib/ensino/banda';
import { tocarNota, tocarPeca } from '@/lib/ensino/som';
import { nomeDaParte, partesParaRepetir, trechoDaMusica, VELOCIDADES, type Velocidade } from '@/lib/ensino/trecho';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

type Musica = Extract<Exercicio, { tipo: 'musica' }>;
const soMusica = (e: Exercicio | null | undefined) => (e?.tipo === 'musica' ? e : null);

/** Tocar a música do culto com bateria, baixo e acordes feitos pelo app. */
export default function TelaBanda() {
  const { id, igrejaId, cultoId } = useLocalSearchParams<{ id: string; igrejaId: string; cultoId: string }>();
  const { token } = useSessao();
  // O treino do teclado traz os acordes de cada parte; o da bateria, a levada.
  const daBateria = useBatidaDaMusica(id, 'bateria');
  const doBaixo = useBatidaDaMusica(id, 'baixo');
  const pedir = (instrumento: 'teclado' | 'bateria' | 'baixo', batida: string | null = null) => ({
    queryKey: ['cultos', igrejaId, 'treino', cultoId, id, instrumento, batida],
    queryFn: () => api.treino(token!, igrejaId, cultoId, id, instrumento, batida), enabled: !!token,
  });
  const acordes = useQuery(pedir('teclado'));
  const bateria = useQuery(pedir('bateria', daBateria));
  // O baixo só muda quando há uma batida escolhida ou combinada: aí o exercício no andamento traz o desenho dela.
  const baixo = useQuery(pedir('baixo', doBaixo));
  const linha = baixo.data?.batida ? baixo.data.exercicios.find((e) => e.id === 'no-andamento') : undefined;
  const erro = acordes.error ?? bateria.error ?? baixo.error;
  const carregando = acordes.isPending || bateria.isPending || baixo.isPending;
  const musica = soMusica(acordes.data?.musicaInteira);
  const levada = soMusica(bateria.data?.musicaInteira);

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: acordes.data?.titulo ?? 'Banda de apoio', headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      {!token && <Cartao titulo="Banda de apoio"><Texto>Entre com seu e-mail para tocar as músicas do culto.</Texto></Cartao>}
      {!!token && carregando && <ActivityIndicator />}
      {!!erro && <Aviso>{`Não consegui montar a banda. ${erro.message}`}</Aviso>}
      {acordes.data && bateria.data && !carregando && (musica && levada ? <Banda musica={musica} levada={levada} musicaId={id} nomeDaLevada={bateria.data.batida?.nome}
        linha={linha?.tipo === 'batida' ? linha : null} nomeDaLinha={baixo.data?.batida?.nome} /> : (
        <Cartao titulo="Ainda não dá para montar a banda">
          <Texto>Falta o BPM, o compasso ou os compassos de cada parte no mapa. Peça para a liderança completar a música.</Texto>
        </Cartao>
      ))}
    </Tela>
  );
}

const TUDO = 'Música inteira';
const MUSICOS: { quem: Musico; rotulo: string }[] = [{ quem: 'bateria', rotulo: 'Bateria' }, { quem: 'baixo', rotulo: 'Baixo' }, { quem: 'acordes', rotulo: 'Acordes' }];
const ROTULO_DURACAO: Record<Duracao, string> = { 0.5: 'Meio compasso', 1: '1 compasso', 2: '2 compassos' };

/** O acerto da pessoa fica no aparelho, por música. */
const chave = (musicaId: string) => `mgb.banda.${musicaId}`;
function lerDuracoes(musicaId: string): Record<string, Duracao> {
  try { return JSON.parse(globalThis.localStorage?.getItem(chave(musicaId)) ?? '{}') as Record<string, Duracao>; } catch { return {}; }
}

function Banda({ musica, levada, musicaId, nomeDaLevada, linha, nomeDaLinha }: {
  musica: Musica; levada: Musica; musicaId: string; nomeDaLevada?: string; linha: Desenho | null; nomeDaLinha?: string;
}) {
  const [parte, setParte] = useState(TUDO);
  const [velocidade, setVelocidade] = useState<Velocidade>(100);
  const [calados, setCalados] = useState<Musico[]>([]);
  const [duracoes, setDuracoes] = useState(() => lerDuracoes(musicaId));

  // A mesma parte aparece várias vezes no mapa; o ajuste é um só.
  const comAcordes = musica.partes.filter((p, i, todas) => p.acordes?.length && todas.findIndex((q) => nomeDaParte(q.nome) === nomeDaParte(p.nome)) === i);
  const vale = (p: Musica['partes'][number]) => {
    const guardada = duracoes[nomeDaParte(p.nome)];
    return guardada && duracoesPossiveis(musica.compasso).includes(guardada) ? guardada : duracaoProvavel(p.acordes!.length, p.compassos, musica.compasso);
  };
  const ajustar = (nome: string, d: Duracao) => {
    const novas = { ...duracoes, [nome]: d };
    setDuracoes(novas);
    try { globalThis.localStorage?.setItem(chave(musicaId), JSON.stringify(novas)); } catch { /* sem espaço ou bloqueado: vale só agora */ }
  };

  const { ex, banda } = useMemo(() => {
    const recortar = (m: Musica) => (parte === TUDO ? { ...m, bpm: Math.round((m.bpm * velocidade) / 100) } : trechoDaMusica(m, parte, velocidade) as Musica | null);
    const recorte = recortar(musica) ?? musica;
    const valem = Object.fromEntries(comAcordes.map((p) => [nomeDaParte(p.nome), vale(p)]));
    const doRecorte = parte === TUDO || !valem[parte] ? valem : Object.fromEntries(recorte.partes.map((p) => [nomeDaParte(p.nome), valem[parte]!]));
    return { ex: recorte, banda: montarBanda(recorte, recortar(levada)?.golpes ?? [], doRecorte, linha) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [musica, levada, linha, parte, velocidade, duracoes]);

  const andamento = useAndamento(ex);
  const mudos = useRef(calados);
  mudos.current = calados;
  const paradas = useRef<{ quem: Musico; parar: () => void }[]>([]);
  const calar = (quem?: Musico) => {
    paradas.current.filter((p) => !quem || p.quem === quem).forEach((p) => p.parar());
    paradas.current = quem ? paradas.current.filter((p) => p.quem !== quem) : [];
  };
  useEffect(() => () => paradas.current.forEach((p) => p.parar()), []);

  const tocarCompasso = (compasso: number, quando: number) => {
    if (compasso < 0) return;
    const segundosPorTempo = 60 / ex.bpm;
    const porCompasso = andamento.segundosPorCompasso / segundosPorTempo;
    const de = compasso * porCompasso;
    // Folga: terço de tempo não é exato em ponto flutuante.
    const deste = banda.sons.filter((s) => s.tempo >= de - 0.01 && s.tempo < de + porCompasso - 0.01 && !mudos.current.includes(s.quem));
    // O que já soou não precisa mais ser parado: guarda os dois últimos compassos, que é o acorde mais longo.
    paradas.current = [...paradas.current.slice(-120), ...deste.flatMap((s) => soar(s, quando + (s.tempo - de) * segundosPorTempo, s.dura * segundosPorTempo).map((parar) => ({ quem: s.quem, parar })))];
  };
  const parar = () => { andamento.parar(); calar(); };
  const comecar = () => { calar(); andamento.comecar({ comClique: false, aoFim: parar, aoCompasso: tocarCompasso }); };
  const alternar = (quem: Musico) => {
    const cala = !calados.includes(quem);
    setCalados((v) => (cala ? [...v, quem] : v.filter((q) => q !== quem)));
    if (cala) calar(quem);
  };

  const acorde = acordeAgora(banda.acordes, andamento.tempo ?? 0);
  const { tocando } = andamento;
  return (
    <>
      <Cartao titulo="Banda de apoio">
        <Texto suave>{`${ex.bpm} BPM · ${ex.compasso}${nomeDaLevada ? ` · Levada: ${nomeDaLevada}` : ''}${nomeDaLinha ? ` · Baixo: ${nomeDaLinha}` : ''}`}</Texto>
        <MapaAndando ex={ex} tempo={andamento.tempo} semAcordes={!!acorde} />
        {acorde && (
          <View accessible accessibilityLabel={`Acorde ${acorde.agora}${acorde.depois ? `, depois ${acorde.depois}` : ''}`} style={estilos.acorde}>
            <Text style={estilos.agora}>{acorde.agora}</Text>
            <Text style={estilos.depois}>{acorde.depois ? `depois ${acorde.depois}` : 'até o fim'}</Text>
          </View>
        )}
        {acorde && <AcordeAndando acorde={acorde.agora} tocando={tocando} />}
        <Botao titulo={tocando ? 'Parar' : `Tocar (${andamento.cliques} cliques antes)`} variante={tocando ? 'secundario' : 'primario'} onPress={tocando ? parar : comecar} />
        <Texto forte>Quem toca</Texto>
        <View style={estilos.fila}>
          {MUSICOS.filter((m) => m.quem === 'bateria' || acorde).map(({ quem, rotulo }) => {
            const toca = !calados.includes(quem);
            return <Pilulas key={quem} valor={toca ? quem : null} aoEscolher={() => alternar(quem)} opcoes={[{ valor: quem, rotulo: `${toca ? '✓' : '✕'} ${rotulo}` }]} />;
          })}
        </View>
        <Texto suave>Cale o seu instrumento e toque no lugar dele. Dá para mudar com a música andando; quem volta entra no próximo compasso.</Texto>
      </Cartao>

      {!acorde && <Cartao titulo="Só a bateria"><Texto>Sem a cifra da igreja no tom do culto, não sei os acordes. Com ela, entram também o baixo e os acordes.</Texto></Cartao>}
      {banda.semSom.length > 0 && <Aviso>{`Não sei tocar ${banda.semSom.join(', ')}. Nesses, ficam só a bateria e você.`}</Aviso>}

      {!tocando && (
        <Cartao titulo="O que tocar">
          <Pilulas valor={parte} aoEscolher={setParte} opcoes={[TUDO, ...partesParaRepetir(musica)].map((p) => ({ valor: p, rotulo: p }))} />
          <Texto forte>Velocidade</Texto>
          <Pilulas valor={String(velocidade)} aoEscolher={(v) => setVelocidade(Number(v) as Velocidade)}
            opcoes={VELOCIDADES.map((v) => ({ valor: String(v), rotulo: v === 100 ? 'Normal' : `${v}%` }))} />
        </Cartao>
      )}
      {!tocando && comAcordes.length > 0 && (
        <Cartao titulo="Quanto dura cada acorde">
          <Texto suave>A cifra não diz a hora da troca, então eu supus pelo número de compassos. Se soar errado, acerte aqui. Fica guardado neste aparelho.</Texto>
          {comAcordes.map((p) => {
            const nome = nomeDaParte(p.nome);
            return (
              <View key={nome} style={{ gap: espaco.p }}>
                <Texto forte>{`${nome}: ${p.acordes!.join('  ')}`}</Texto>
                <Pilulas valor={String(vale(p))} aoEscolher={(v) => ajustar(nome, Number(v) as Duracao)}
                  opcoes={duracoesPossiveis(musica.compasso).map((d) => ({ valor: String(d), rotulo: ROTULO_DURACAO[d] }))} />
              </View>
            );
          })}
        </Cartao>
      )}
      <Texto suave>É um acompanhamento simples feito pelo app, não o arranjo da gravação.</Texto>
    </>
  );
}

function soar(s: Som, quando: number, segundos: number): (() => void)[] {
  if (s.peca) return [tocarPeca(s.peca, quando, 0.6)];
  const volume = s.quem === 'baixo' ? 0.35 : 0.3 / s.notas!.length;
  return s.notas!.map((n) => tocarNota(n, Math.max(0.2, segundos * 0.95), quando, volume));
}

const estilos = StyleSheet.create({
  acorde: { alignItems: 'center' },
  agora: { fontFamily: fontes.tituloForte, fontSize: 52, color: cores.texto },
  depois: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.textoSuave },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
});
