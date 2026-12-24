import { tr } from '@/lib/idioma';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { EscolherSubida, fraseDaContagem, useBandaNosAcordes } from '@/lib/ensino/acompanhamento';
import { nomeNaAula } from '@/lib/ensino/avaliacao';
import { medida } from '@/lib/ensino/compasso';
import { ControleBpm } from '@/lib/ensino/controle-bpm';
import { EscreverSequencia, useSequencia } from '@/lib/ensino/escrever-sequencia';
import { FileiraDeAcordes } from '@/lib/ensino/fileira-de-acordes';
import { limitarBpm } from '@/lib/ensino/ferramentas';
import { type FormaDaGuitarra, formasDaGuitarra, type JeitoDaGuitarra, JEITOS_DA_GUITARRA, notasDaGuitarra, sonsDaGuitarra, toquesDaGuitarra } from '@/lib/ensino/guitarra-nos-acordes';
import type { CompassoDaBanda } from '@/lib/ensino/improviso';
import { MaoQueAcompanha } from '@/lib/ensino/mao-que-acompanha';
import { noTrecho, trechosDe } from '@/lib/ensino/trechos';
import { audio, tocarNota } from '@/lib/ensino/som';
import { lerAcorde } from '@/lib/musicas/acorde';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { BotaoVoltar } from '@/lib/voltar';

const FORMAS: Record<FormaDaGuitarra, { rotulo: string; explica: string }> = {
  pequenos: { rotulo: tr('Acordes pequenos'), explica: tr('Três notas nas três cordas finas. Aparecem sem embolar com o violão e o teclado, e a mão quase não anda.') },
  power: { rotulo: tr('Power chords'), explica: tr('A nota do acorde, a quinta e a oitava. Dão peso ao refrão e aguentam a distorção.') },
};
const JEITOS: Record<JeitoDaGuitarra, { rotulo: string; explica: string }> = {
  segurar: { rotulo: tr('Segurar'), explica: tr('Uma palhetada no 1 e o som até o fim do compasso.') },
  'por-tempo': { rotulo: tr('Uma por tempo'), explica: tr('Marca o tempo. Bom para crescer antes do refrão.') },
  quebrado: { rotulo: tr('Uma nota por vez'), explica: tr('Segure a forma inteira e palhete corda por corda. Bom para a estrofe.') },
  colcheias: { rotulo: tr('Colcheias'), explica: tr('Som curto e igual, com a lateral da mão da palheta encostada perto da ponte.') },
};

/** O que a guitarra toca nos acordes da pessoa, com a banda em volta. Não pede login nem internet. */
export default function TelaGuitarraNosAcordes() {
  const vindo = useLocalSearchParams<{ acordes?: string; forma?: string; jeito?: string; bpm?: string; compasso?: string }>();
  const { texto, setTexto, acordes, compassos, naoEntendi } = useSequencia(vindo.acordes);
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
  const trechos = useMemo(() => trechosDe(compassos, compasso), [compassos, compasso]);
  const doAcorde = useCallback((i: number, agora: number) => sonsDaGuitarra(acordes[i]!, formas[i]!, jeito, agora, compasso, quem === 'app'), [acordes, formas, jeito, compasso, quem]);
  const { vez, daVez } = useBandaNosAcordes({ trechos, compasso, bpm, sobe, tocando, passos: medida(compasso).passosPorCompasso, doAcorde });
  // Parada, a pessoa escolhe o acorde; tocando, a tela segue a banda.
  const atual = daVez ?? (tocando ? 0 : Math.min(olhando, acordes.length - 1));
  const forma = formas[atual];
  const comNome = formas.map((f, k) => ({ nome: acordes[k]!, forma: f }));
  const nomear = (n: number) => lerAcorde(acordes[atual]!)!.nomes[n % 12] ?? nomeNaAula(n);

  const alternar = () => {
    const pode = tocando || !!audio();
    setSemSom(!pode);
    if (pode) setTocando(!tocando);
  };
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Guitarra nos acordes'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      <EscreverSequencia explica={tr('Escreva os acordes e veja o que a guitarra pode tocar. Cada um vale um compasso.')} texto={texto} acordes={acordes} naoEntendi={naoEntendi}
        compasso={compasso} aoEscrever={(t) => { setTocando(false); setOlhando(0); setTexto(t); }} aoEscolherCompasso={setCompasso} />
      {forma && (
        <Cartao titulo={tr('A guitarra')}>
          <Pilulas valor={tipo} aoEscolher={setTipo} opcoes={(['pequenos', 'power'] as const).map((f) => ({ valor: f, rotulo: FORMAS[f].rotulo }))} />
          <Texto>{FORMAS[tipo].explica}</Texto>
          <FileiraDeAcordes acordes={comNome} atual={atual} aoEscolher={(i) => { setTocando(false); setOlhando(i); }} />
          <Texto forte>{`${acordes[atual]}: ${notasDaGuitarra(forma).map(nomear).join(', ')}.`}</Texto>
          <MaoQueAcompanha instrumento="guitarra" acordes={comNome} atual={atual} notas={notasDaGuitarra(forma)} toques={noTrecho(toquesDaGuitarra(forma, jeito, compasso), trechos[atual]!)}
            compasso={compasso} vez={daVez === null ? null : vez} aoTocar={(n) => tocarNota(n, 1)} nome={nomear} />
          <Pilulas valor={jeito} aoEscolher={setJeito} opcoes={jeitos.map((j) => ({ valor: j, rotulo: JEITOS[j].rotulo }))} />
          <Texto>{JEITOS[jeito].explica}</Texto>
          <Pilulas valor={quem} aoEscolher={setQuem} opcoes={[{ valor: 'app', rotulo: tr('O app toca a guitarra') }, { valor: 'eu', rotulo: tr('Eu toco a guitarra') }]} />
          <ControleBpm bpm={bpm} aoMudar={setBpm} />
          <EscolherSubida sobe={sobe} aoEscolher={setSobe} />
          <Botao variante="ambar" titulo={tocando ? tr('Parar a banda') : tr('Tocar com a banda')} onPress={alternar} />
          {vez && <Texto forte>{vez.compasso < 0 ? fraseDaContagem(compasso) : tr('Agora em {0} BPM.', vez.bpm)}</Texto>}
          {semSom && <Aviso>{tr('Este aparelho não conseguiu tocar o som.')}</Aviso>}
          <Texto suave>{tr('É um começo, não o único jeito certo. Aqui não tem nota: ouça se você está junto com a banda.')}</Texto>
        </Cartao>
      )}
    </Tela>
  );
}
