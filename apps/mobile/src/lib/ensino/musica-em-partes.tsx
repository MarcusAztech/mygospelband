import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { pressionado } from '@/lib/acessivel';
import { API_URL } from '@/lib/api';
import { armazenamento } from '@/lib/armazenamento';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { AcordeAndando } from '@/lib/ensino/acorde-andando';
import { AcordesNaVez, EscolherCompasso, EscolherParte, fraseDaContagem, useVoltas } from '@/lib/ensino/acompanhamento';
import {
  acordeNoRoteiro, BPM_COMUM, compassoDaVirada, compassoDoRoteiro, compassoValido, escreverMusica, type GolpeDaBateria, JEITOS_DA_PARTE, type JeitoDaParte, lerMusica, lerPartes, golpesDaParte, linkDaMusica, MAIS_COMPASSOS, MAIS_PARTES,
  mudarTomDasPartes, NOMES_DAS_PARTES, PARTES_COMUNS, type ParteDaBateria, porAcordes, porParte, sonsDoRoteiro, totalDeCompassos, usaAGravacao, type ViradaDaParte, VIRADAS_DA_PARTE, viradaEscolhida,
} from '@/lib/ensino/bateria-na-musica';
import { medida, medidaDoExercicio } from '@/lib/ensino/compasso';
import { ControleBpm } from '@/lib/ensino/controle-bpm';
import { BateriaDesenhada } from '@/lib/ensino/bateria-desenhada';
import { Bateria3D } from '@/lib/ensino/em-3d/bateria-3d';
import { Grade } from '@/lib/ensino/exercicios-golpes';
import { limitarBpm } from '@/lib/ensino/ferramentas';
import { type CompassoDaBanda, contagemDe, type ParteDaBanda, TEMPOS } from '@/lib/ensino/improviso';
import { ferramentaDoInstrumento } from '@/lib/ensino/acordes-da-musica';
import { COMO_DIVIDIR, escreverCompassos, lerCompassos, nomeDoCompasso } from '@/lib/ensino/compassos-escritos';
import { MAXIMO_DE_ACORDES } from '@/lib/ensino/sequencia';
import { GuardarMusica } from '@/lib/ensino/guardar-musica';
import { audio } from '@/lib/ensino/som';
import { TAMANHOS } from '@/lib/ensino/viradas';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { linkWhatsappGrupo } from '@/lib/mensagem-culto';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const CHAVE = 'mgb.bateria-na-musica';
const JEITOS: Record<JeitoDaParte, { rotulo: string; explica: string }> = {
  calma: { rotulo: 'Calma', explica: 'Só chimbal e bumbo. Deixa a voz na frente.' },
  comum: { rotulo: 'Comum', explica: 'Entra a caixa. Serve para quase tudo.' },
  cheia: { rotulo: 'Cheia', explica: 'A mão vai para o prato. Guarde para o ponto mais forte.' },
};
const JEITOS_DA_BANDA: Record<JeitoDaParte, string> = {
  calma: 'A banda toca pouco e deixa a voz na frente.', comum: 'A banda inteira, sem pressa. Serve para quase tudo.', cheia: 'A banda enche. Guarde para o ponto mais forte.',
};
const INSTRUMENTOS = [['violao', 'Violão'], ['guitarra', 'Guitarra'], ['teclado', 'Teclado'], ['baixo', 'Baixo'], ['voz', 'Vozes']] as const;
const VIRADA: Record<ViradaDaParte, string> = { auto: 'O app escolhe', sem: 'Sem virada', ...TAMANHOS };
const COMPASSOS = [2, 4, 8, 16];

/** Os acordes de uma parte. Só muda a música quando entende algum. */
function AcordesDaParte({ parte, aoMudar }: { parte: ParteDaBateria; aoMudar: (acordes: string[]) => void }) {
  const [texto, setTexto] = useState(escreverCompassos(parte.acordes));
  const { naoEntendi } = lerCompassos(texto, MAIS_COMPASSOS);
  return (
    <>
      <Texto suave>{`Acordes, um por compasso. Use % para repetir. ${COMO_DIVIDIR}`}</Texto>
      <Campo value={texto} placeholder="Ex.: G D Em C" accessibilityLabel={`Acordes de ${parte.nome}`} autoCorrect={false} autoCapitalize="none"
        onChangeText={(t) => { setTexto(t); const { compassos } = lerCompassos(t, MAIS_COMPASSOS); if (compassos.length) aoMudar(compassos); }} />
      {naoEntendi.length > 0 && <Aviso>{`Não entendi: ${naoEntendi.join(', ')}. A banda toca sem ${naoEntendi.length > 1 ? 'eles' : 'ele'}.`}</Aviso>}
    </>
  );
}

/** Uma música do começo ao fim, parte por parte, com a banda. `bateria` mostra a levada e as viradas. Não pede login nem internet. */
export function MusicaEmPartes({ bateria = false }: { bateria?: boolean }) {
  const vindo = useLocalSearchParams<{ partes?: string; bpm?: string; compasso?: string; fora?: string }>();
  const [partes, setPartes] = useState<ParteDaBateria[]>(() => { const veio = lerPartes(vindo.partes); return veio.length ? veio : PARTES_COMUNS; });
  const [compasso, setCompasso] = useState<CompassoDaBanda>(compassoValido(vindo.compasso));
  const [bpm, setBpm] = useState(limitarBpm(Number(vindo.bpm) || BPM_COMUM));
  const [olhando, setOlhando] = useState(0);
  const [fora, setFora] = useState<ParteDaBanda | null>(vindo.fora === 'baixo' || vindo.fora === 'acordes' || vindo.fora === 'bateria' ? vindo.fora : null);
  // Muda quando o texto dos acordes precisa ser escrito de novo por fora do campo.
  const [escrita, setEscrita] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);
  // Quem não veio de uma música volta à que montou.
  useEffect(() => {
    if (vindo.partes) return;
    let aqui = true;
    void armazenamento.ler(CHAVE).catch(() => null).then((g) => { const guardada = lerMusica(g); if (!aqui || !guardada) return; setPartes(guardada.partes); setBpm(guardada.bpm); setCompasso(guardada.compasso); setEscrita((n) => n + 1); });
    return () => { aqui = false; };
  }, [vindo.partes]);
  const mudar = (o: { partes?: ParteDaBateria[]; bpm?: number; compasso?: CompassoDaBanda }) => {
    const nova = { partes, bpm, compasso, ...o };
    setTocando(false);
    setPartes(nova.partes);
    setBpm(nova.bpm);
    setCompasso(nova.compasso);
    if (!vindo.partes) void armazenamento.gravar(CHAVE, escreverMusica(nova)).catch(() => undefined);
  };
  const mudarTom = (semitons: number, desde = 0) => { if (desde) setOlhando(desde); mudar({ partes: mudarTomDasPartes(partes, semitons, desde) }); setEscrita((n) => n + 1); };
  const mandar = async () => {
    const mensagem = `Vamos treinar esta música, parte por parte, em ${bpm} BPM. Abra e tire da banda o que você toca: ${linkDaMusica(API_URL || (typeof window !== 'undefined' ? window.location.origin : ''), { partes, bpm, compasso })}`;
    if (Platform.OS === 'web') await Linking.openURL(linkWhatsappGrupo(mensagem)).catch(() => undefined);
    else await Share.share({ message: mensagem }).catch(() => undefined);
  };

  const sons = useCallback((n: number, agora: number) => sonsDoRoteiro(partes, n, compasso, agora, fora), [partes, compasso, fora]);
  // A levada da gravação pode ter semicolcheia: aí a tela anda de quatro em quatro por tempo.
  const passos = medida(compasso, partes.some((p) => usaAGravacao(p, compasso))).passosPorCompasso;
  const vez = useVoltas({ bpm, sobe: 0, porVolta: totalDeCompassos(partes), tempos: TEMPOS[compasso] }, contagemDe(compasso), tocando, sons, passos);
  const soa = vez && vez.compasso >= 0 ? compassoDoRoteiro(partes, vez.compasso, compasso, bpm) : null;
  // Parada, a pessoa escolhe a parte; tocando, a tela segue a banda.
  const atual = soa ? soa.parte : tocando ? 0 : Math.min(olhando, partes.length - 1);
  const parte = partes[atual]!;
  const depois = partes[atual + 1];
  const daGravacao = usaAGravacao(parte, compasso);
  const acorde = soa ? acordeNoRoteiro(partes, vez!.compasso, (vez!.passo * TEMPOS[compasso]) / passos, compasso) : acordeNoRoteiro([parte], 0, 0, compasso);
  const virada = viradaEscolhida(partes, atual, compasso, bpm);
  const jeitoEscrito = (p: ParteDaBateria) => (usaAGravacao(p, compasso) ? 'Da gravação' : JEITOS[p.jeito].rotulo);
  const editar = (o: Partial<ParteDaBateria>) => { setOlhando(atual); mudar({ partes: partes.map((p, i) => (i === atual ? { ...p, ...o } : p)) }); };
  const levada = (golpes: GolpeDaBateria[]) => ({ id: 'parte', tipo: 'levada' as const, instrucao: '', bpm, compasso, tempos: TEMPOS[compasso], golpes });
  const soando = levada(soa?.naVirada && virada ? compassoDaVirada(parte, virada) : golpesDaParte(parte, compasso));
  /** O passo de agora na grade deste desenho, que pode ser mais larga. */
  const passoEm = (golpes: GolpeDaBateria[]) => Math.floor((vez!.passo * medidaDoExercicio(levada(golpes)).passosPorCompasso) / passos);
  const passoDaVez = soa ? passoEm(soando.golpes) : null;
  const grade = (golpes: GolpeDaBateria[], daVez: boolean) => <Grade ex={levada(golpes)} compasso={0} passo={daVez ? passoEm(golpes) : null} />;

  const alternar = () => {
    const pode = tocando || !!audio();
    setSemSom(!pode);
    if (pode) setTocando(!tocando);
  };
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: bateria ? 'Bateria na música' : 'Música em partes', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      <Cartao titulo="As partes da música">
        <Texto>{bateria ? 'Monte a música na ordem. Cada parte tem a sua levada, e uma virada leva à próxima. Toque numa parte para mudar.' : 'Monte a música na ordem. Toque numa parte para escrever os acordes dela.'}</Texto>
        <View style={estilos.partes}>
          {partes.map((p, i) => (
            <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${i + 1}ª parte, ${p.nome}, ${p.compassos} compassos, ${jeitoEscrito(p)}`} {...pressionado(i === atual)}
              style={[estilos.parte, i === atual && estilos.agora]} onPress={() => { setTocando(false); setOlhando(i); }}>
              <Text style={estilos.nome}>{p.nome}</Text>
              <Texto suave>{`${p.compassos} · ${jeitoEscrito(p).toLowerCase()}`}</Texto>
            </Pressable>
          ))}
        </View>
        {partes.length < MAIS_PARTES && (
          <>
            <Texto suave>{`Pôr depois de ${parte.nome}:`}</Texto>
            <Fila>{NOMES_DAS_PARTES.map((n) => <Acao key={n} titulo={n} rotulo={`Pôr ${n} depois de ${parte.nome}`} aoTocar={() => { mudar({ partes: porParte(partes, atual, n) }); setOlhando(atual + 1); }} />)}</Fila>
          </>
        )}
        <EscolherCompasso valor={compasso} aoEscolher={(c) => mudar({ compasso: c })} />
        <Fila>
          <Acao titulo="Descer meio tom" aoTocar={() => mudarTom(-1)} />
          <Acao titulo="Subir meio tom" aoTocar={() => mudarTom(1)} />
          <Acao titulo="Mandar para a banda" aoTocar={() => void mandar()} />
        </Fila>
      </Cartao>
      <Cartao titulo="Do começo ao fim">
        {bateria ? <Pilulas valor={fora ? 'eu' : 'app'} aoEscolher={(q) => setFora(q === 'eu' ? 'bateria' : null)} opcoes={[{ valor: 'app', rotulo: 'O app toca a bateria' }, { valor: 'eu', rotulo: 'Eu toco a bateria' }]} />
          : <EscolherParte fora={fora} aoEscolher={setFora} />}
        <ControleBpm bpm={bpm} aoMudar={(n) => mudar({ bpm: n })} />
        <Botao variante="ambar" titulo={tocando ? 'Parar a banda' : 'Tocar com a banda'} onPress={alternar} />
        {soa ? <Texto forte>{soa.faltam > 1 ? `Faltam ${soa.faltam} compassos.${depois ? ` Depois vem ${depois.nome}.` : ''}` : depois ? `Agora prepara: vem ${depois.nome}.` : 'Último compasso.'}</Texto> : vez && <Texto forte>{fraseDaContagem(compasso)}</Texto>}
        {soa && <AcordesNaVez acordes={parte.acordes.map(nomeDoCompasso)} daVez={soa.noCompasso % parte.acordes.length} />}
        {!bateria && soa && <Texto forte>{`Agora é ${acorde.agora}.${acorde.depois ? ` Depois vem ${acorde.depois}.` : ''}`}</Texto>}
        {!bateria && <AcordeAndando acorde={acorde.agora} tocando={tocando} />}
        {semSom && <Aviso>Este aparelho não conseguiu tocar o som.</Aviso>}
        <Texto suave>No fim a música recomeça. Aqui não tem nota: ouça se você está junto com a banda.</Texto>
      </Cartao>
      <Cartao titulo={parte.nome}>
        <Pilulas valor={daGravacao ? 'gravacao' : parte.jeito} aoEscolher={(j) => { if (j !== 'gravacao') editar({ jeito: j, levada: undefined }); }}
          opcoes={[...(daGravacao ? [{ valor: 'gravacao' as const, rotulo: 'Da gravação' }] : []), ...JEITOS_DA_PARTE.map((j) => ({ valor: j, rotulo: JEITOS[j].rotulo }))]} />
        <Texto>{daGravacao ? 'A bateria faz a levada que o app ouviu na gravação. Escolher outra tira esta.' : bateria ? JEITOS[parte.jeito].explica : JEITOS_DA_BANDA[parte.jeito]}</Texto>
        <AcordesDaParte key={`${atual} ${partes.length} ${escrita}`} parte={parte} aoMudar={(acordes) => { setOlhando(atual); mudar({ partes: porAcordes(partes, atual, acordes) }); }} />
        {partes.filter((p) => p.nome === parte.nome).length > 1 && <Texto suave>{`Vale para as outras partes ${parte.nome} que têm os mesmos acordes.`}</Texto>}
        {atual > 0 && (
          <Fila>
            <Acao titulo="Subir meio tom daqui até o fim" aoTocar={() => mudarTom(1, atual)} />
            <Acao titulo="Subir um tom daqui até o fim" aoTocar={() => mudarTom(2, atual)} />
          </Fila>
        )}
        {bateria ? (
          <>
            <Bateria3D ex={soando} compasso={0} passo={passoDaVez}><BateriaDesenhada ex={soando} compasso={0} passo={passoDaVez} /></Bateria3D>
            {grade(golpesDaParte(parte, compasso), !!soa && !soa.naVirada)}
            <Texto suave>{atual ? 'No primeiro compasso, prato no 1.' : 'A música começa com prato no 1.'}</Texto>
            {depois && (
              <>
                <Texto forte>{`Virada para ${depois.nome}`}</Texto>
                <Pilulas valor={parte.virada} aoEscolher={(v) => editar({ virada: v })} opcoes={VIRADAS_DA_PARTE.map((v) => ({ valor: v, rotulo: VIRADA[v] }))} />
                {virada ? <><Texto>{`${virada.nome}. ${virada.quando}`}</Texto>{grade(compassoDaVirada(parte, virada), !!soa?.naVirada)}</>
                  : <Texto suave>{parte.virada === 'sem' ? 'A levada segue até o fim da parte.' : `Nenhuma deste tamanho funciona bem em ${bpm} BPM. Escolha outro.`}</Texto>}
              </>
            )}
            <Texto suave>As levadas e viradas são um começo, não o único jeito certo.</Texto>
          </>
        ) : (
          <>
            <Texto suave>Ver o que tocar nesta parte:</Texto>
            <Fila>{INSTRUMENTOS.map(([id, nome]) => <Acao key={id} titulo={nome} rotulo={`Ver ${parte.nome} em ${nome}`} aoTocar={() => router.push(ferramentaDoInstrumento(id)!.rota(parte.acordes.slice(0, MAXIMO_DE_ACORDES), { bpm, compasso }))} />)}</Fila>
          </>
        )}
        <Texto suave>Compassos nesta parte</Texto>
        <Pilulas valor={String(parte.compassos)} aoEscolher={(c) => editar({ compassos: Number(c) })} opcoes={[...new Set([...COMPASSOS, parte.compassos])].sort((a, b) => a - b).map((c) => ({ valor: String(c), rotulo: String(c) }))} />
        {partes.length > 1 && <Fila><Acao alerta titulo="Tirar esta parte" rotulo={`Tirar ${parte.nome}, a ${atual + 1}ª parte`} aoTocar={() => { mudar({ partes: partes.filter((_, i) => i !== atual) }); setOlhando(Math.max(0, atual - 1)); }} /></Fila>}
      </Cartao>
      <GuardarMusica atual={{ partes, bpm, compasso }} aoAbrir={(m) => { mudar(m); setOlhando(0); setEscrita((n) => n + 1); }} />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  partes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  parte: { paddingVertical: espaco.p, paddingHorizontal: espaco.m, borderRadius: raio.campo, borderWidth: 2, borderColor: cores.primariaFundo, backgroundColor: cores.primariaFundo },
  agora: { borderColor: cores.primaria },
  nome: { fontFamily: fontes.titulo, fontSize: 16, color: cores.primariaTexto },
});
