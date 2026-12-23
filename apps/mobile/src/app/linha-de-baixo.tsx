import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { armazenamento } from '@/lib/armazenamento';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { EscolherCompasso, EscolherSubida, fraseDaContagem, useVoltas } from '@/lib/ensino/acompanhamento';
import { ControleBpm } from '@/lib/ensino/controle-bpm';
import { limitarBpm } from '@/lib/ensino/ferramentas';
import { type CompassoDaBanda, contagemDe, TEMPOS } from '@/lib/ensino/improviso';
import { type EstiloDaLinha, ESTILOS_DA_LINHA, linhaDeBaixo, notaNaVez, sonsComALinha } from '@/lib/ensino/linha-de-baixo';
import { CHAVE_DA_SEQUENCIA, lerSequencia, mudarTomDaSequencia } from '@/lib/ensino/sequencia';
import { audio } from '@/lib/ensino/som';
import { TablaturaDoBaixo } from '@/lib/ensino/tablatura-do-baixo';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { BotaoVoltar } from '@/lib/voltar';

const COMUM = 'G D Em C';
const ESTILOS: Record<EstiloDaLinha, { rotulo: string; explica: string }> = {
  fundamental: { rotulo: 'Só a fundamental', explica: 'A nota que dá nome ao acorde, junto com o bumbo. Já segura a banda inteira.' },
  quinta: { rotulo: 'Com a quinta', explica: 'A quinta responde à fundamental: uma corda mais fina, duas casas à frente.' },
  oitava: { rotulo: 'Com a oitava', explica: 'A mesma nota mais aguda, duas cordas adiante, e volta pela quinta. Boa para refrão.' },
  passagem: { rotulo: 'Com passagem', explica: 'A última nota do compasso já leva ao próximo acorde. Toque essa nota curta.' },
};
/** A menor divisão que acende a nota certa em todos os compassos. */
const PASSOS_POR_TEMPO = 6;

/** Monta uma linha de baixo para os acordes da pessoa, em tablatura, com a banda em volta. Não pede login nem internet. */
export default function TelaLinhaDeBaixo() {
  const vindo = useLocalSearchParams<{ acordes?: string; estilo?: string; bpm?: string; compasso?: string }>();
  const [texto, setTexto] = useState(vindo.acordes ?? '');
  const [estilo, setEstilo] = useState<EstiloDaLinha>(ESTILOS_DA_LINHA.find((e) => e === vindo.estilo) ?? 'fundamental');
  const [compasso, setCompasso] = useState<CompassoDaBanda>(vindo.compasso === '3/4' || vindo.compasso === '6/8' ? vindo.compasso : '4/4');
  const [bpm, setBpm] = useState(limitarBpm(Number(vindo.bpm) || 65));
  const [sobe, setSobe] = useState(0);
  const [quem, setQuem] = useState<'app' | 'eu'>('app');
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);
  useEffect(() => {
    let aqui = true;
    // Quem já escreveu uma sequência em Acordes encontra a mesma aqui.
    void armazenamento.ler(CHAVE_DA_SEQUENCIA).catch(() => null).then((guardado) => { if (aqui) setTexto((t) => t || guardado || COMUM); });
    return () => { aqui = false; };
  }, []);

  const { acordes, naoEntendi } = useMemo(() => lerSequencia(texto), [texto]);
  const linha = useMemo(() => linhaDeBaixo(acordes, estilo, compasso), [acordes, estilo, compasso]);
  const sons = useCallback((n: number, agora: number) => { const c = n % acordes.length; return sonsComALinha(acordes[c]!, linha[c]!, agora, compasso, quem === 'app'); }, [acordes, linha, compasso, quem]);
  const tempos = TEMPOS[compasso];
  const vez = useVoltas({ bpm, sobe, porVolta: Math.max(1, acordes.length), tempos }, contagemDe(compasso), tocando && acordes.length > 0, sons, tempos * PASSOS_POR_TEMPO);
  const daVez = vez && vez.compasso >= 0 && linha.length ? vez.compasso % linha.length : null;
  const soa = daVez === null ? null : { compasso: daVez, nota: notaNaVez(linha[daVez]!, vez!.passo / PASSOS_POR_TEMPO) };

  const escrever = (t: string) => { setTocando(false); setTexto(t); };
  const alternar = () => {
    const pode = tocando || !!audio();
    setSemSom(!pode);
    if (pode) setTocando(!tocando);
  };
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Linha de baixo', headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      <Cartao titulo="Os acordes da música">
        <Texto>Escreva os acordes e veja o que o baixo pode tocar. Cada um vale um compasso.</Texto>
        <Campo value={texto} onChangeText={escrever} placeholder={`Ex.: ${COMUM}`} accessibilityLabel="Sequência de acordes" autoCorrect={false} autoCapitalize="none" />
        {naoEntendi.length > 0 && <Aviso>{`Não entendi: ${naoEntendi.join(', ')}. Vou montar sem ${naoEntendi.length > 1 ? 'eles' : 'ele'}.`}</Aviso>}
        {acordes.length > 0 && (
          <Fila>
            <Acao titulo="Descer meio tom" aoTocar={() => escrever(mudarTomDaSequencia(texto, -1))} />
            <Acao titulo="Subir meio tom" aoTocar={() => escrever(mudarTomDaSequencia(texto, 1))} />
          </Fila>
        )}
        <EscolherCompasso valor={compasso} aoEscolher={setCompasso} />
      </Cartao>
      {acordes.length > 0 && (
        <Cartao titulo="A linha">
          <Pilulas valor={estilo} aoEscolher={setEstilo} opcoes={ESTILOS_DA_LINHA.map((e) => ({ valor: e, rotulo: ESTILOS[e].rotulo }))} />
          <Texto>{ESTILOS[estilo].explica}</Texto>
          <TablaturaDoBaixo acordes={acordes} linha={linha} compasso={compasso} soa={soa} />
          <Texto suave>A corda mais fina fica em cima. O número é a casa, e 0 é a corda solta.</Texto>
          <Pilulas valor={quem} aoEscolher={setQuem} opcoes={[{ valor: 'app', rotulo: 'O app toca a linha' }, { valor: 'eu', rotulo: 'Eu toco o baixo' }]} />
          <ControleBpm bpm={bpm} aoMudar={setBpm} />
          <EscolherSubida sobe={sobe} aoEscolher={setSobe} />
          <Botao variante="ambar" titulo={tocando ? 'Parar a banda' : 'Tocar com a banda'} onPress={alternar} />
          {vez && <Texto forte>{vez.compasso < 0 ? fraseDaContagem(compasso) : `Agora em ${vez.bpm} BPM.`}</Texto>}
          {semSom && <Aviso>Este aparelho não conseguiu tocar o som.</Aviso>}
          <Texto suave>É um começo, não a única linha certa. Aqui não tem nota: ouça se você está junto com o bumbo.</Texto>
        </Cartao>
      )}
    </Tela>
  );
}
