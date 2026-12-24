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
import { limitarBpm } from '@/lib/ensino/ferramentas';
import { FileiraDeAcordes } from '@/lib/ensino/fileira-de-acordes';
import { GradeDeLinhas, type LinhaDaGrade, toqueNoPasso } from '@/lib/ensino/grade-das-maos';
import type { CompassoDaBanda } from '@/lib/ensino/improviso';
import { MaoQueAcompanha } from '@/lib/ensino/mao-que-acompanha';
import { capoDaSequencia } from '@/lib/ensino/sequencia';
import { audio, tocarNota } from '@/lib/ensino/som';
import { noTrecho, trechosDe } from '@/lib/ensino/trechos';
import { type Dedo, formasDoViolao, type JeitoDoViolao, JEITOS_DO_VIOLAO, sonsDoViolao, toquesDoViolao } from '@/lib/ensino/violao-nos-acordes';
import { lerAcorde } from '@/lib/musicas/acorde';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { juntar } from '@/lib/prontidao-dados';
import { BotaoVoltar } from '@/lib/voltar';

const JEITOS: Record<JeitoDoViolao, { rotulo: string; explica: string }> = {
  aberta: { rotulo: tr('Batida aberta'), explica: tr('Só para baixo, no apoio do compasso. Boa para trocar de acorde com calma.') },
  batida: { rotulo: tr('Batida cheia'), explica: tr('A mão desce e sobe sem parar, mesmo quando não encosta nas cordas.') },
  dedilhado: { rotulo: tr('Dedilhado'), explica: tr('O polegar toca a corda mais grossa do acorde. Os outros dedos ficam parados, um em cada corda fina.') },
};
const DEDOS: { dedo: Dedo; nome: string }[] = [{ dedo: 'A', nome: tr('Anelar') }, { dedo: 'M', nome: tr('Médio') }, { dedo: 'I', nome: tr('Indicador') }, { dedo: 'P', nome: tr('Polegar') }];

/** O que o violão toca nos acordes da pessoa, com a banda em volta. Não pede login nem internet. */
export default function TelaViolaoNosAcordes() {
  const vindo = useLocalSearchParams<{ acordes?: string; jeito?: string; bpm?: string; compasso?: string; capo?: string }>();
  const { texto, setTexto, acordes, compassos, naoEntendi } = useSequencia(vindo.acordes);
  const [jeito, setJeito] = useState<JeitoDoViolao>(JEITOS_DO_VIOLAO.find((j) => j === vindo.jeito) ?? 'batida');
  const [compasso, setCompasso] = useState<CompassoDaBanda>(vindo.compasso === '3/4' || vindo.compasso === '6/8' ? vindo.compasso : '4/4');
  const [bpm, setBpm] = useState(limitarBpm(Number(vindo.bpm) || 65));
  const [comCapo, setComCapo] = useState(vindo.capo === 'sim');
  const [sobe, setSobe] = useState(0);
  const [quem, setQuem] = useState<'app' | 'eu'>('app');
  const [olhando, setOlhando] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);

  const capo = useMemo(() => capoDaSequencia(acordes), [acordes]);
  const preso = comCapo ? capo : null;
  const naMao = useMemo(() => formasDoViolao(acordes, preso), [acordes, preso]);
  const trechos = useMemo(() => trechosDe(compassos, compasso), [compassos, compasso]);
  const doAcorde = useCallback((i: number, agora: number) => sonsDoViolao(acordes[i]!, naMao[i]!.notas, jeito, agora, compasso, quem === 'app'), [acordes, naMao, jeito, compasso, quem]);
  const { vez, daVez } = useBandaNosAcordes({ trechos, compasso, bpm, sobe, tocando, passos: medida(compasso).passosPorCompasso, doAcorde });
  // Parada, a pessoa escolhe o acorde; tocando, a tela segue a banda.
  const atual = daVez ?? (tocando ? 0 : Math.min(olhando, acordes.length - 1));
  const mao = naMao[atual];
  const nomear = (n: number) => lerAcorde(acordes[atual]!)!.nomes[n % 12] ?? nomeNaAula(n);

  const toques = mao ? noTrecho(toquesDoViolao(mao.notas, jeito, compasso), trechos[atual]!) : [];
  const linhas = (): LinhaDaGrade[] => {
    if (jeito === 'dedilhado') return DEDOS.map(({ dedo, nome }) => ({ nome, rotulo: nome, marca: (i) => { const t = toqueNoPasso(toques, compasso, i); return t?.dedo === dedo ? nomear(t.notas[0]!) : null; } }));
    return [{ nome: tr('Mão'), rotulo: tr('A mão toca'), marca: (i) => { const t = toqueNoPasso(toques, compasso, i); return t ? (t.sentido === 'cima' ? '↑' : '↓') : null; } }];
  };
  const alternar = () => {
    const pode = tocando || !!audio();
    setSemSom(!pode);
    if (pode) setTocando(!tocando);
  };
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Violão nos acordes'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      <EscreverSequencia explica={tr('Escreva os acordes e veja o que o violão pode tocar. Cada um vale um compasso.')} texto={texto} acordes={acordes} naoEntendi={naoEntendi}
        compasso={compasso} aoEscrever={(t) => { setTocando(false); setOlhando(0); setTexto(t); }} aoEscolherCompasso={setCompasso} />
      {mao && (
        <Cartao titulo={tr('O violão')}>
          {capo && (
            <>
              <Pilulas valor={comCapo ? 'com' : 'sem'} aoEscolher={(v) => setComCapo(v === 'com')} opcoes={[{ valor: 'sem', rotulo: tr('Sem capotraste') }, { valor: 'com', rotulo: tr('Capotraste na casa {0}', capo.casa) }]} />
              <Texto suave>{comCapo ? tr('O som continua {0}. Conte as casas a partir do capotraste.', juntar([...new Set(acordes)])) : tr('Fica mais fácil com capotraste na casa {0}: {1}.', capo.casa, capo.semPestana ? tr('sem pestana') : tr('com menos pestana'))}</Texto>
            </>
          )}
          <FileiraDeAcordes acordes={naMao} atual={atual} aoEscolher={(i) => { setTocando(false); setOlhando(i); }} />
          {mao.forma ? <MaoQueAcompanha instrumento="violao" acordes={naMao} atual={atual} notas={mao.notas} toques={toques} compasso={compasso} vez={daVez === null ? null : vez} aoTocar={(n) => tocarNota(n + (preso?.casa ?? 0), 1)} nome={(n) => nomear(n + (preso?.casa ?? 0))} />
            : <Texto>{tr('Não achei uma posição confortável para {0}. A banda toca esse.', mao.nome)}</Texto>}
          <Pilulas valor={jeito} aoEscolher={setJeito} opcoes={JEITOS_DO_VIOLAO.map((j) => ({ valor: j, rotulo: JEITOS[j].rotulo }))} />
          <Texto>{JEITOS[jeito].explica}</Texto>
          {mao.forma && <GradeDeLinhas linhas={linhas()} compasso={compasso} passo={daVez === null ? null : vez!.passo} />}
          <Pilulas valor={quem} aoEscolher={setQuem} opcoes={[{ valor: 'app', rotulo: tr('O app toca o violão') }, { valor: 'eu', rotulo: tr('Eu toco o violão') }]} />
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
