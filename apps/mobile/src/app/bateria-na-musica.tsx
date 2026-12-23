import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { pressionado } from '@/lib/acessivel';
import { armazenamento } from '@/lib/armazenamento';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { EscolherCompasso, fraseDaContagem, useVoltas } from '@/lib/ensino/acompanhamento';
import {
  compassoDaVirada, compassoDoRoteiro, escreverPartes, type GolpeDaBateria, JEITOS_DA_PARTE, type JeitoDaParte, lerPartes, levadaDaParte, MAIS_PARTES, NOMES_DAS_PARTES, novaParte, PARTES_COMUNS,
  type ParteDaBateria, sonsDoRoteiro, totalDeCompassos, type ViradaDaParte, VIRADAS_DA_PARTE, viradaEscolhida,
} from '@/lib/ensino/bateria-na-musica';
import { medida } from '@/lib/ensino/compasso';
import { ControleBpm } from '@/lib/ensino/controle-bpm';
import { Grade } from '@/lib/ensino/exercicios-golpes';
import { limitarBpm } from '@/lib/ensino/ferramentas';
import { type CompassoDaBanda, contagemDe, TEMPOS } from '@/lib/ensino/improviso';
import { audio } from '@/lib/ensino/som';
import { TAMANHOS } from '@/lib/ensino/viradas';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const CHAVE = 'mgb.bateria-na-musica';
const JEITOS: Record<JeitoDaParte, { rotulo: string; explica: string }> = {
  calma: { rotulo: 'Calma', explica: 'Só chimbal e bumbo. Deixa a voz na frente.' },
  comum: { rotulo: 'Comum', explica: 'Entra a caixa. Serve para quase tudo.' },
  cheia: { rotulo: 'Cheia', explica: 'A mão vai para o prato. Guarde para o ponto mais forte.' },
};
const VIRADA: Record<ViradaDaParte, string> = { auto: 'O app escolhe', sem: 'Sem virada', ...TAMANHOS };
const COMPASSOS = [2, 4, 8, 16];

/** A bateria de uma música do começo ao fim, com a banda em volta. Não pede login nem internet. */
export default function TelaBateriaNaMusica() {
  const vindo = useLocalSearchParams<{ partes?: string; bpm?: string; compasso?: string }>();
  const [partes, setPartes] = useState<ParteDaBateria[]>(() => { const veio = lerPartes(vindo.partes); return veio.length ? veio : PARTES_COMUNS; });
  const [compasso, setCompasso] = useState<CompassoDaBanda>(vindo.compasso === '3/4' || vindo.compasso === '6/8' ? vindo.compasso : '4/4');
  const [bpm, setBpm] = useState(limitarBpm(Number(vindo.bpm) || 70));
  const [olhando, setOlhando] = useState(0);
  const [quem, setQuem] = useState<'app' | 'eu'>('app');
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);
  // Quem não veio de uma música volta às partes que montou.
  useEffect(() => {
    if (vindo.partes) return;
    let aqui = true;
    void armazenamento.ler(CHAVE).catch(() => null).then((g) => { const guardadas = lerPartes(g ?? undefined); if (aqui && guardadas.length) setPartes(guardadas); });
    return () => { aqui = false; };
  }, [vindo.partes]);
  const mudar = (novas: ParteDaBateria[]) => {
    setTocando(false);
    setPartes(novas);
    if (!vindo.partes) void armazenamento.gravar(CHAVE, escreverPartes(novas)).catch(() => undefined);
  };

  const sons = useCallback((n: number, agora: number) => sonsDoRoteiro(partes, n, compasso, agora, quem === 'app'), [partes, compasso, quem]);
  const vez = useVoltas({ bpm, sobe: 0, porVolta: totalDeCompassos(partes), tempos: TEMPOS[compasso] }, contagemDe(compasso), tocando, sons, medida(compasso).passosPorCompasso);
  const soa = vez && vez.compasso >= 0 ? compassoDoRoteiro(partes, vez.compasso, compasso, bpm) : null;
  // Parada, a pessoa escolhe a parte; tocando, a tela segue a banda.
  const atual = soa ? soa.parte : tocando ? 0 : Math.min(olhando, partes.length - 1);
  const parte = partes[atual]!;
  const depois = partes[atual + 1];
  const virada = viradaEscolhida(partes, atual, compasso, bpm);
  const editar = (o: Partial<ParteDaBateria>) => { setOlhando(atual); mudar(partes.map((p, i) => (i === atual ? { ...p, ...o } : p))); };
  const grade = (golpes: GolpeDaBateria[], passo: number | null) => <Grade ex={{ id: 'parte', tipo: 'levada', instrucao: '', bpm, compasso, tempos: TEMPOS[compasso], golpes }} compasso={0} passo={passo} />;

  const alternar = () => {
    const pode = tocando || !!audio();
    setSemSom(!pode);
    if (pode) setTocando(!tocando);
  };
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Bateria na música', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      <Cartao titulo="As partes da música">
        <Texto>Monte a música na ordem. Cada parte tem a sua levada, e uma virada leva à próxima. Toque numa parte para mudar.</Texto>
        <View style={estilos.partes}>
          {partes.map((p, i) => (
            <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${i + 1}ª parte, ${p.nome}, ${p.compassos} compassos, ${JEITOS[p.jeito].rotulo}`} {...pressionado(i === atual)}
              style={[estilos.parte, i === atual && estilos.agora]} onPress={() => { setTocando(false); setOlhando(i); }}>
              <Text style={estilos.nome}>{p.nome}</Text>
              <Texto suave>{`${p.compassos} · ${JEITOS[p.jeito].rotulo.toLowerCase()}`}</Texto>
            </Pressable>
          ))}
        </View>
        {partes.length < MAIS_PARTES && (
          <>
            <Texto suave>{`Pôr depois de ${parte.nome}:`}</Texto>
            <Fila>{NOMES_DAS_PARTES.map((n) => <Acao key={n} titulo={n} rotulo={`Pôr ${n} depois de ${parte.nome}`} aoTocar={() => { mudar([...partes.slice(0, atual + 1), novaParte(n, n === 'Verso' || n === 'Refrão' || n === 'Ponte' ? 8 : 4), ...partes.slice(atual + 1)]); setOlhando(atual + 1); }} />)}</Fila>
          </>
        )}
        <EscolherCompasso valor={compasso} aoEscolher={setCompasso} />
      </Cartao>
      <Cartao titulo="Do começo ao fim">
        <Pilulas valor={quem} aoEscolher={setQuem} opcoes={[{ valor: 'app', rotulo: 'O app toca a bateria' }, { valor: 'eu', rotulo: 'Eu toco a bateria' }]} />
        <ControleBpm bpm={bpm} aoMudar={(n) => { setTocando(false); setBpm(n); }} />
        <Botao variante="ambar" titulo={tocando ? 'Parar a banda' : 'Tocar com a banda'} onPress={alternar} />
        {soa ? <Texto forte>{soa.faltam > 1 ? `Faltam ${soa.faltam} compassos.${depois ? ` Depois vem ${depois.nome}.` : ''}` : depois ? `Agora prepara: vem ${depois.nome}.` : 'Último compasso.'}</Texto> : vez && <Texto forte>{fraseDaContagem(compasso)}</Texto>}
        {semSom && <Aviso>Este aparelho não conseguiu tocar o som.</Aviso>}
        <Texto suave>O baixo e os acordes são de treino, não os da sua música. No fim ela recomeça.</Texto>
        <Texto suave>É um começo, não o único jeito certo. Aqui não tem nota: ouça se você está junto com a banda.</Texto>
      </Cartao>
      <Cartao titulo={parte.nome}>
        <Pilulas valor={parte.jeito} aoEscolher={(jeito) => editar({ jeito })} opcoes={JEITOS_DA_PARTE.map((j) => ({ valor: j, rotulo: JEITOS[j].rotulo }))} />
        <Texto>{JEITOS[parte.jeito].explica}</Texto>
        {grade(levadaDaParte(parte.jeito, compasso), soa && !soa.naVirada ? vez!.passo : null)}
        <Texto suave>{atual ? 'No primeiro compasso, prato no 1.' : 'A música começa com prato no 1.'}</Texto>
        {depois && (
          <>
            <Texto forte>{`Virada para ${depois.nome}`}</Texto>
            <Pilulas valor={parte.virada} aoEscolher={(v) => editar({ virada: v })} opcoes={VIRADAS_DA_PARTE.map((v) => ({ valor: v, rotulo: VIRADA[v] }))} />
            {virada ? <><Texto>{`${virada.nome}. ${virada.quando}`}</Texto>{grade(compassoDaVirada(parte.jeito, virada), soa?.naVirada ? vez!.passo : null)}</>
              : <Texto suave>{parte.virada === 'sem' ? 'A levada segue até o fim da parte.' : `Nenhuma deste tamanho funciona bem em ${bpm} BPM. Escolha outro.`}</Texto>}
          </>
        )}
        <Texto suave>Compassos nesta parte</Texto>
        <Pilulas valor={String(parte.compassos)} aoEscolher={(c) => editar({ compassos: Number(c) })} opcoes={[...new Set([...COMPASSOS, parte.compassos])].sort((a, b) => a - b).map((c) => ({ valor: String(c), rotulo: String(c) }))} />
        {partes.length > 1 && <Fila><Acao alerta titulo="Tirar esta parte" rotulo={`Tirar ${parte.nome}, a ${atual + 1}ª parte`} aoTocar={() => { mudar(partes.filter((_, i) => i !== atual)); setOlhando(Math.max(0, atual - 1)); }} /></Fila>}
      </Cartao>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  partes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  parte: { paddingVertical: espaco.p, paddingHorizontal: espaco.m, borderRadius: raio.campo, borderWidth: 2, borderColor: cores.primariaFundo, backgroundColor: cores.primariaFundo },
  agora: { borderColor: cores.primaria },
  nome: { fontFamily: fontes.titulo, fontSize: 16, color: cores.primariaTexto },
});
