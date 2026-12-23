import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { pressionado } from '@/lib/acessivel';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { EscolherSubida, fraseDaContagem, useVoltas } from '@/lib/ensino/acompanhamento';
import { nomeNaAula } from '@/lib/ensino/avaliacao';
import { ControleBpm } from '@/lib/ensino/controle-bpm';
import { EscreverSequencia, useSequencia } from '@/lib/ensino/escrever-sequencia';
import { limitarBpm } from '@/lib/ensino/ferramentas';
import { type FormaDaGuitarra, formasDaGuitarra, type JeitoDaGuitarra, JEITOS_DA_GUITARRA, notasDaGuitarra, sonsDaGuitarra } from '@/lib/ensino/guitarra-nos-acordes';
import { type CompassoDaBanda, contagemDe, TEMPOS } from '@/lib/ensino/improviso';
import { audio, tocarNota } from '@/lib/ensino/som';
import { lerAcorde } from '@/lib/musicas/acorde';
import { Desenho } from '@/lib/musicas/acordes-da-musica';
import { Aviso } from '@/lib/musicas/campos-musica';
import { O_QUE_E_O_NUMERO } from '@/lib/musicas/desenho-acorde';
import { NoViolao } from '@/lib/musicas/ver-acorde';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const FORMAS: Record<FormaDaGuitarra, { rotulo: string; explica: string }> = {
  pequenos: { rotulo: 'Acordes pequenos', explica: 'Três notas nas três cordas finas. Aparecem sem embolar com o violão e o teclado, e a mão quase não anda.' },
  power: { rotulo: 'Power chords', explica: 'A nota do acorde, a quinta e a oitava. Dão peso ao refrão e aguentam a distorção.' },
};
const JEITOS: Record<JeitoDaGuitarra, { rotulo: string; explica: string }> = {
  segurar: { rotulo: 'Segurar', explica: 'Uma palhetada no 1 e o som até o fim do compasso.' },
  'por-tempo': { rotulo: 'Uma por tempo', explica: 'Marca o tempo. Bom para crescer antes do refrão.' },
  quebrado: { rotulo: 'Uma nota por vez', explica: 'Segure a forma inteira e palhete corda por corda. Bom para a estrofe.' },
  colcheias: { rotulo: 'Colcheias', explica: 'Som curto e igual, com a lateral da mão da palheta encostada perto da ponte.' },
};

/** O que a guitarra toca nos acordes da pessoa, com a banda em volta. Não pede login nem internet. */
export default function TelaGuitarraNosAcordes() {
  const vindo = useLocalSearchParams<{ acordes?: string; forma?: string; jeito?: string; bpm?: string; compasso?: string }>();
  const { texto, setTexto, acordes, naoEntendi } = useSequencia(vindo.acordes);
  const [tipo, setTipo] = useState<FormaDaGuitarra>(vindo.forma === 'power' ? 'power' : 'pequenos');
  const [pedido, setJeito] = useState<JeitoDaGuitarra>(JEITOS_DA_GUITARRA[tipo].find((j) => j === vindo.jeito) ?? 'segurar');
  const [compasso, setCompasso] = useState<CompassoDaBanda>(vindo.compasso === '3/4' || vindo.compasso === '6/8' ? vindo.compasso : '4/4');
  const [bpm, setBpm] = useState(limitarBpm(Number(vindo.bpm) || 65));
  const [sobe, setSobe] = useState(0);
  const [quem, setQuem] = useState<'app' | 'eu'>('app');
  const [olhando, setOlhando] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);

  const jeitos = JEITOS_DA_GUITARRA[tipo];
  const jeito = jeitos.includes(pedido) ? pedido : 'segurar';
  const formas = useMemo(() => formasDaGuitarra(acordes, tipo), [acordes, tipo]);
  const sons = useCallback((n: number, agora: number) => { const c = n % acordes.length; return sonsDaGuitarra(acordes[c]!, formas[c]!, jeito, agora, compasso, quem === 'app'); }, [acordes, formas, jeito, compasso, quem]);
  const vez = useVoltas({ bpm, sobe, porVolta: Math.max(1, acordes.length), tempos: TEMPOS[compasso] }, contagemDe(compasso), tocando && acordes.length > 0, sons, TEMPOS[compasso]);
  // Parada, a pessoa escolhe o acorde; tocando, a tela segue a banda.
  const atual = vez && vez.compasso >= 0 && acordes.length ? vez.compasso % acordes.length : tocando ? 0 : Math.min(olhando, acordes.length - 1);
  const forma = formas[atual];
  const nomear = (n: number) => lerAcorde(acordes[atual]!)!.nomes[n % 12] ?? nomeNaAula(n);

  const alternar = () => {
    const pode = tocando || !!audio();
    setSemSom(!pode);
    if (pode) setTocando(!tocando);
  };
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Guitarra nos acordes', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      <EscreverSequencia explica="Escreva os acordes e veja o que a guitarra pode tocar. Cada um vale um compasso." texto={texto} acordes={acordes} naoEntendi={naoEntendi}
        compasso={compasso} aoEscrever={(t) => { setTocando(false); setOlhando(0); setTexto(t); }} aoEscolherCompasso={setCompasso} />
      {forma && (
        <Cartao titulo="A guitarra">
          <Pilulas valor={tipo} aoEscolher={setTipo} opcoes={(['pequenos', 'power'] as const).map((f) => ({ valor: f, rotulo: FORMAS[f].rotulo }))} />
          <Texto>{FORMAS[tipo].explica}</Texto>
          <View style={estilos.fila}>
            {formas.map((f, i) => (
              <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${i + 1}º acorde, ${acordes[i]}`} {...pressionado(i === atual)} style={[estilos.acorde, i === atual && estilos.agora]}
                onPress={() => { setTocando(false); setOlhando(i); }}>
                <Text style={estilos.nome}>{acordes[i]}</Text>
                <Desenho forma={f} />
              </Pressable>
            ))}
          </View>
          <Texto suave>{O_QUE_E_O_NUMERO}</Texto>
          <Texto forte>{`${acordes[atual]}: ${notasDaGuitarra(forma).map(nomear).join(', ')}.`}</Texto>
          <NoViolao instrumento="guitarra" forma={forma} aoTocar={(n) => tocarNota(n, 1)} nome={nomear} soou={0} />
          <Pilulas valor={jeito} aoEscolher={setJeito} opcoes={jeitos.map((j) => ({ valor: j, rotulo: JEITOS[j].rotulo }))} />
          <Texto>{JEITOS[jeito].explica}</Texto>
          <Pilulas valor={quem} aoEscolher={setQuem} opcoes={[{ valor: 'app', rotulo: 'O app toca a guitarra' }, { valor: 'eu', rotulo: 'Eu toco a guitarra' }]} />
          <ControleBpm bpm={bpm} aoMudar={setBpm} />
          <EscolherSubida sobe={sobe} aoEscolher={setSobe} />
          <Botao variante="ambar" titulo={tocando ? 'Parar a banda' : 'Tocar com a banda'} onPress={alternar} />
          {vez && <Texto forte>{vez.compasso < 0 ? fraseDaContagem(compasso) : `Agora em ${vez.bpm} BPM.`}</Texto>}
          {semSom && <Aviso>Este aparelho não conseguiu tocar o som.</Aviso>}
          <Texto suave>É um começo, não o único jeito certo. Aqui não tem nota: ouça se você está junto com a banda.</Texto>
        </Cartao>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  acorde: { minWidth: 88, alignItems: 'center', gap: 2, paddingVertical: espaco.p, paddingHorizontal: 5, borderRadius: raio.campo, borderWidth: 2, borderColor: cores.primariaFundo, backgroundColor: cores.primariaFundo },
  agora: { borderColor: cores.primaria },
  nome: { fontFamily: fontes.titulo, fontSize: 16, color: cores.primariaTexto },
});
