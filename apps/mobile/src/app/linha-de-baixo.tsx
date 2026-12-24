import { tr } from '@/lib/idioma';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { EscolherSubida, fraseDaContagem, useBandaNosAcordes } from '@/lib/ensino/acompanhamento';
import { nomeNaAula } from '@/lib/ensino/avaliacao';
import { ControleBpm } from '@/lib/ensino/controle-bpm';
import { EscreverSequencia, useSequencia } from '@/lib/ensino/escrever-sequencia';
import { limitarBpm } from '@/lib/ensino/ferramentas';
import { type CompassoDaBanda, TEMPOS } from '@/lib/ensino/improviso';
import { alternaNaLinha } from '@/lib/ensino/em-3d/alterna';
import { dedosDaLinha, type EstiloDaLinha, ESTILOS_DA_LINHA, linhaDeBaixo, notaNaVez, sonsComALinha } from '@/lib/ensino/linha-de-baixo';
import { LugaresNoBraco } from '@/lib/ensino/no-instrumento';
import { trechosDe } from '@/lib/ensino/trechos';
import { audio } from '@/lib/ensino/som';
import { VirarBraco } from '@/lib/ensino/virar-braco';
import { TablaturaDoBaixo } from '@/lib/ensino/tablatura-do-baixo';
import { AFINACAO_BAIXO } from '@/lib/musicas/acorde';
import { Aviso } from '@/lib/musicas/campos-musica';
import { O_QUE_E_O_NUMERO } from '@/lib/musicas/desenho-acorde';
import { Pilulas } from '@/lib/pilulas';
import { BotaoVoltar } from '@/lib/voltar';

const ESTILOS: Record<EstiloDaLinha, { rotulo: string; explica: string }> = {
  fundamental: { rotulo: tr('Só a fundamental'), explica: tr('A nota que dá nome ao acorde, junto com o bumbo. Já segura a banda inteira.') },
  quinta: { rotulo: tr('Com a quinta'), explica: tr('A quinta responde à fundamental: uma corda mais fina, duas casas à frente.') },
  oitava: { rotulo: tr('Com a oitava'), explica: tr('A mesma nota mais aguda, duas cordas adiante, e volta pela quinta. Boa para refrão.') },
  passagem: { rotulo: tr('Com passagem'), explica: tr('A última nota do compasso já leva ao próximo acorde. Toque essa nota curta.') },
};
/** A menor divisão que acende a nota certa em todos os compassos. */
const PASSOS_POR_TEMPO = 6;

/** Monta uma linha de baixo para os acordes da pessoa, em tablatura, com a banda em volta. Não pede login nem internet. */
export default function TelaLinhaDeBaixo() {
  const vindo = useLocalSearchParams<{ acordes?: string; estilo?: string; bpm?: string; compasso?: string }>();
  const { texto, setTexto, acordes, compassos, naoEntendi } = useSequencia(vindo.acordes);
  const [estilo, setEstilo] = useState<EstiloDaLinha>(ESTILOS_DA_LINHA.find((e) => e === vindo.estilo) ?? 'fundamental');
  const [compasso, setCompasso] = useState<CompassoDaBanda>(vindo.compasso === '3/4' || vindo.compasso === '6/8' ? vindo.compasso : '4/4');
  const [bpm, setBpm] = useState(limitarBpm(Number(vindo.bpm) || 65));
  const [sobe, setSobe] = useState(0);
  const [quem, setQuem] = useState<'app' | 'eu'>('app');
  const [olhando, setOlhando] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);

  const trechos = useMemo(() => trechosDe(compassos, compasso), [compassos, compasso]);
  const linha = useMemo(() => linhaDeBaixo(acordes, estilo, compasso, trechos.map((t) => t.dura)), [acordes, estilo, compasso, trechos]);
  const doAcorde = useCallback((i: number, agora: number) => sonsComALinha(acordes[i]!, linha[i]!, agora, compasso, quem === 'app'), [acordes, linha, compasso, quem]);
  const { vez, daVez } = useBandaNosAcordes({ trechos, compasso, bpm, sobe, tocando, passos: TEMPOS[compasso] * PASSOS_POR_TEMPO, doAcorde });
  const soa = daVez === null ? null : { acorde: daVez, nota: notaNaVez(linha[daVez]!, vez!.passo / PASSOS_POR_TEMPO - trechos[daVez]!.de) };

  // Parada, a pessoa escolhe o acorde; tocando, o braço segue a banda.
  const atual = daVez ?? (tocando ? 0 : Math.min(olhando, acordes.length - 1));
  const noBraco = linha[atual] ?? [];
  const dedos = dedosDaLinha(noBraco);
  const outraMao = alternaNaLinha(linha, soa && { ...soa, volta: Math.floor(vez!.compasso / (trechos.at(-1)!.compasso + 1)) }, atual);
  const nomes = new Map(noBraco.map((n) => [n.nota, n.nome]));

  const alternar = () => {
    const pode = tocando || !!audio();
    setSemSom(!pode);
    if (pode) setTocando(!tocando);
  };
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Linha de baixo'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      <EscreverSequencia explica={tr('Escreva os acordes e veja o que o baixo pode tocar. Cada um vale um compasso.')} texto={texto} acordes={acordes} naoEntendi={naoEntendi}
        compasso={compasso} aoEscrever={(t) => { setTocando(false); setOlhando(0); setTexto(t); }} aoEscolherCompasso={setCompasso} />
      {acordes.length > 0 && (
        <Cartao titulo={tr('A linha')}>
          <Pilulas valor={estilo} aoEscolher={setEstilo} opcoes={ESTILOS_DA_LINHA.map((e) => ({ valor: e, rotulo: ESTILOS[e].rotulo }))} />
          <Texto>{ESTILOS[estilo].explica}</Texto>
          <TablaturaDoBaixo acordes={acordes} linha={linha} compasso={compasso} soa={soa} atual={atual} aoEscolher={(i) => { setTocando(false); setOlhando(i); }} />
          <Texto suave>{tr('A corda mais fina fica em cima. O número é a casa, e 0 é a corda solta. Toque num acorde para ver no braço.')}</Texto>
          <Texto forte>{`${acordes[atual]}: ${[...new Set(nomes.values())].join(', ')}.`}</Texto>
          <LugaresNoBraco instrumento="baixo" afinacao={AFINACAO_BAIXO} posicoes={noBraco} agora={soa ? [noBraco[soa.nota]!] : undefined} soou={soa ? 1 + soa.acorde * 10 + soa.nota : 0} outraMao={outraMao}
            dedos={dedos ? noBraco.flatMap(({ corda, casa }, i) => (dedos[i] ? [{ corda, casa, dedo: dedos[i] }] : [])) : undefined} nome={(n) => nomes.get(n) ?? nomeNaAula(n)} />
          {dedos?.some(Boolean) && <Texto suave>{O_QUE_E_O_NUMERO}</Texto>}
          <VirarBraco />
          <Pilulas valor={quem} aoEscolher={setQuem} opcoes={[{ valor: 'app', rotulo: tr('O app toca a linha') }, { valor: 'eu', rotulo: tr('Eu toco o baixo') }]} />
          <ControleBpm bpm={bpm} aoMudar={setBpm} />
          <EscolherSubida sobe={sobe} aoEscolher={setSobe} />
          <Botao variante="ambar" titulo={tocando ? tr('Parar a banda') : tr('Tocar com a banda')} onPress={alternar} />
          {vez && <Texto forte>{vez.compasso < 0 ? fraseDaContagem(compasso) : tr('Agora em {0} BPM.', vez.bpm)}</Texto>}
          {semSom && <Aviso>{tr('Este aparelho não conseguiu tocar o som.')}</Aviso>}
          <Texto suave>{tr('É um começo, não a única linha certa. Aqui não tem nota: ouça se você está junto com o bumbo.')}</Texto>
        </Cartao>
      )}
    </Tela>
  );
}
