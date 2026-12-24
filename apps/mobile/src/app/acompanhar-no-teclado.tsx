import { tr } from '@/lib/idioma';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { EscolherSubida, fraseDaContagem, useBandaNosAcordes } from '@/lib/ensino/acompanhamento';
import { dizerTroca, type JeitoDoTeclado, JEITOS_DO_TECLADO, maosDosAcordes, sonsDasMaos, teclasDaVez, toquesDoCompasso } from '@/lib/ensino/acompanhar-no-teclado';
import { nomeNaAula } from '@/lib/ensino/avaliacao';
import { medida } from '@/lib/ensino/compasso';
import { ControleBpm } from '@/lib/ensino/controle-bpm';
import { dedosNasTeclas, fraseDosDedos } from '@/lib/ensino/dedos-do-acorde';
import { poseNoTeclado } from '@/lib/ensino/em-3d/pose-no-teclado';
import { Teclado3D } from '@/lib/ensino/em-3d/teclado-3d';
import { EscreverSequencia, useSequencia } from '@/lib/ensino/escrever-sequencia';
import { limitarBpm } from '@/lib/ensino/ferramentas';
import { GradeDasMaos } from '@/lib/ensino/grade-das-maos';
import type { CompassoDaBanda } from '@/lib/ensino/improviso';
import { noTrecho, trechosDe } from '@/lib/ensino/trechos';
import { audio, tocarNota } from '@/lib/ensino/som';
import { Tecladinho } from '@/lib/ensino/tecladinho';
import { lerAcorde } from '@/lib/musicas/acorde';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { BotaoVoltar } from '@/lib/voltar';

const JEITOS: Record<JeitoDoTeclado, { rotulo: string; explica: string }> = {
  segurar: { rotulo: tr('Segurar'), explica: tr('As duas mãos no 1 e o som até o fim do compasso. Deixa espaço para a voz.') },
  'por-tempo': { rotulo: tr('Uma por tempo'), explica: tr('A direita marca o tempo. Boa quando não há bateria.') },
  'vai-e-vem': { rotulo: tr('Vai e vem'), explica: tr('A esquerda toca, a direita responde. Dá balanço sem encher.') },
  quebrado: { rotulo: tr('Uma nota por vez'), explica: tr('A direita sobe e desce pelo acorde. Bom para começo de música e oração.') },
};
const nada = () => undefined;

/** O que cada mão faz no teclado nos acordes da pessoa, com a banda em volta. Não pede login nem internet. */
export default function TelaAcompanharNoTeclado() {
  const vindo = useLocalSearchParams<{ acordes?: string; jeito?: string; bpm?: string; compasso?: string }>();
  const { texto, setTexto, acordes, compassos, naoEntendi } = useSequencia(vindo.acordes);
  const [jeito, setJeito] = useState<JeitoDoTeclado>(JEITOS_DO_TECLADO.find((j) => j === vindo.jeito) ?? 'segurar');
  const [compasso, setCompasso] = useState<CompassoDaBanda>(vindo.compasso === '3/4' || vindo.compasso === '6/8' ? vindo.compasso : '4/4');
  const [bpm, setBpm] = useState(limitarBpm(Number(vindo.bpm) || 65));
  const [perto, setPerto] = useState<'perto' | 'junto'>('perto');
  const [sobe, setSobe] = useState(0);
  const [quem, setQuem] = useState<'app' | 'eu'>('app');
  const [olhando, setOlhando] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);

  const maos = useMemo(() => maosDosAcordes(acordes, perto === 'perto'), [acordes, perto]);
  const trechos = useMemo(() => trechosDe(compassos, compasso), [compassos, compasso]);
  const doAcorde = useCallback((i: number, agora: number) => sonsDasMaos(acordes[i]!, toquesDoCompasso(maos[i]!, jeito, compasso), agora, compasso, quem === 'app'), [acordes, maos, jeito, compasso, quem]);
  const { vez, daVez } = useBandaNosAcordes({ trechos, compasso, bpm, sobe, tocando, passos: medida(compasso).passosPorCompasso, doAcorde });
  // Parada, a pessoa escolhe o acorde; tocando, a tela segue a banda.
  const atual = daVez ?? (tocando ? 0 : Math.min(olhando, acordes.length - 1));
  const seguinte = (atual + 1) % Math.max(1, acordes.length);
  const mao = maos[atual], depois = maos[seguinte];
  const nomear = (n: number) => lerAcorde(acordes[atual]!)!.nomes[n % 12] ?? nomeNaAula(n);

  const toques = mao ? noTrecho(toquesDoCompasso(mao, jeito, compasso), trechos[atual]!) : [];
  const alternar = () => {
    const pode = tocando || !!audio();
    setSemSom(!pode);
    if (pode) setTocando(!tocando);
  };
  const troca = () => {
    if (!mao || !depois || acordes.length < 2) return null;
    const nomes = lerAcorde(acordes[seguinte]!)!.nomes;
    return tr('Depois vem {0}. {1}', acordes[seguinte], dizerTroca(mao, depois, (n) => nomes[n % 12] ?? nomear(n)));
  };
  const nasTeclas = mao ? [mao.esquerda, ...mao.direita] : [];
  const dedos = dedosNasTeclas(nasTeclas, true);
  const frase = fraseDosDedos(nasTeclas, true);
  const soam = daVez === null ? null : teclasDaVez(toques, compasso, vez!.passo);
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Acompanhar no teclado'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      <EscreverSequencia explica={tr('Escreva os acordes e veja o que cada mão faz. Cada um vale um compasso.')} texto={texto} acordes={acordes} naoEntendi={naoEntendi}
        compasso={compasso} aoEscrever={(t) => { setTocando(false); setOlhando(0); setTexto(t); }} aoEscolherCompasso={setCompasso} />
      {mao && (
        <Cartao titulo={tr('As duas mãos')}>
          <Pilulas valor={jeito} aoEscolher={setJeito} opcoes={JEITOS_DO_TECLADO.map((j) => ({ valor: j, rotulo: JEITOS[j].rotulo }))} />
          <Texto>{JEITOS[jeito].explica}</Texto>
          <Pilulas valor={String(atual)} aoEscolher={(i) => { setTocando(false); setOlhando(Number(i)); }} opcoes={acordes.map((a, i) => ({ valor: String(i), rotulo: a }))} />
          <GradeDasMaos toques={toques} compasso={compasso} passo={daVez === null ? null : vez!.passo} nomear={nomear} />
          <Teclado3D notas={maos.flatMap((m) => [m.esquerda, ...m.direita])} pose={poseNoTeclado(nasTeclas, dedos, { agora: soam, duasMaos: true })} nome={nomear} aoTocar={(n) => { tocarNota(n, 1); }}>
            <Tecladinho notas={maos.flatMap((m) => [m.esquerda, ...m.direita])} alvo={nasTeclas} acertadas={[]} errada={null} nome={nomear} acesa={tr('do acorde')} destaque={soam ?? []} dedos={dedos} aoTocar={(n) => tocarNota(n, 1)} aoSoltar={nada} />
          </Teclado3D>
          <Texto forte>{tr('Esquerda: {0}. Direita: {1}.', nomear(mao.esquerda), mao.direita.map(nomear).join(', '))}</Texto>
          {frase && <Texto suave>{`${frase}.`}</Texto>}
          {troca() && <Texto>{troca()}</Texto>}
          <Pilulas valor={perto} aoEscolher={setPerto} opcoes={[{ valor: 'perto', rotulo: tr('Mão anda pouco') }, { valor: 'junto', rotulo: tr('Todos na posição básica') }]} />
          <Pilulas valor={quem} aoEscolher={setQuem} opcoes={[{ valor: 'app', rotulo: tr('O app toca as mãos') }, { valor: 'eu', rotulo: tr('Eu toco o teclado') }]} />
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
