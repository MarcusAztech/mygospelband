import { tr } from '@/lib/idioma';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { armazenamento } from '../armazenamento';
import { Botao, Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Acao, Aviso, Fila } from '../musicas/campos-musica';
import { ComoSeFaz } from '../musicas/ver-acorde';
import { Pilulas } from '../pilulas';
import { SeletorTom } from '../seletor-tom';
import { AcordesNaVez, EscolherCompasso, EscolherJeito, EscolherParte, EscolherSubida, fraseDaContagem, useAcompanhamento } from './acompanhamento';
import { ControleBpm } from './controle-bpm';
import { GuardarSequencia } from './guardar-sequencia';
import { COMO_DIVIDIR, escreverCompassos, lerCompassos, temDividido } from './compassos-escritos';
import { acordesDoCompasso, type CompassoDaBanda, type JeitoDaBanda, type ParteDaBanda } from './improviso';
import { capoDaSequencia, CHAVE_DA_SEQUENCIA, MAXIMO_DE_ACORDES, mudarTomDaSequencia, sequenciasProntas } from './sequencia';
import { trechoNoTempo, trechosDe } from './trechos';
import { audio } from './som';

const COMPASSOS = ['1', '2'] as const;

/** A pessoa escreve os acordes e a banda repete, mostrando como se faz cada um na hora da troca. `inicial`, `noBpm`, `noCompasso`, `noCada`, `semParte` e `noJeito` vêm de quem abriu a partir de outra tela. */
export function MinhaSequencia({ inicial = '', noBpm = 65, noCompasso = '4/4', noCada = '1', semParte = null, noJeito = 'comum' }: { inicial?: string; noBpm?: number; noCompasso?: CompassoDaBanda; noCada?: (typeof COMPASSOS)[number]; semParte?: ParteDaBanda | null; noJeito?: JeitoDaBanda }) {
  const router = useRouter();
  const [texto, setTexto] = useState(inicial);
  const [tomDasProntas, setTomDasProntas] = useState('G');
  const [verProntas, setVerProntas] = useState(false);
  const [bpm, setBpm] = useState(noBpm);
  const [cada, setCada] = useState(noCada);
  const [tipo, setTipo] = useState<CompassoDaBanda>(noCompasso);
  const [fora, setFora] = useState<ParteDaBanda | null>(semParte);
  const [jeito, setJeito] = useState(noJeito);
  const [sobe, setSobe] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [comCapo, setComCapo] = useState(false);
  const [semSom, setSemSom] = useState(false);
  useEffect(() => {
    let aqui = true;
    void armazenamento.ler(CHAVE_DA_SEQUENCIA).catch(() => null).then((guardado) => { if (aqui && guardado) setTexto((t) => t || guardado); });
    return () => { aqui = false; };
  }, []);

  const { compassos: escritos, naoEntendi } = useMemo(() => lerCompassos(texto), [texto]);
  const acordes = useMemo(() => escritos.flatMap(acordesDoCompasso), [escritos]);
  const paraAbrir = escreverCompassos(escritos);
  const capo = useMemo(() => capoDaSequencia(acordes), [acordes]);
  // O som não muda: o capotraste só troca o que a mão do violão faz.
  const naMao = comCapo && capo ? capo.formas : acordes;
  const repeticoes = Number(cada);
  const compassos = useMemo(() => escritos.flatMap((c) => Array<string>(repeticoes).fill(c)), [escritos, repeticoes]);
  const vez = useAcompanhamento(compassos, bpm, tocando && acordes.length > 0, tipo, fora, sobe, jeito);
  const trechos = useMemo(() => trechosDe(escritos, tipo), [escritos, tipo]);
  const daVez = !vez ? null : vez.compasso < 0 ? -1 : trechoNoTempo(trechos, Math.floor(vez.compasso / repeticoes), vez.tempo);
  const agora = daVez === null ? null : naMao[Math.max(daVez, 0)];
  const depois = daVez === null || daVez < 0 ? null : naMao[(daVez + 1) % naMao.length];

  const escrever = (t: string) => { setTocando(false); setTexto(t); };
  const alternar = () => {
    const pode = tocando || !!audio();
    setSemSom(!pode);
    if (!pode) return;
    if (!tocando) void armazenamento.gravar(CHAVE_DA_SEQUENCIA, texto).catch(() => undefined);
    setTocando(!tocando);
  };
  return (
    <>
      <Cartao titulo={tr('Os seus acordes')}>
        <Texto>{tr('Escreva a sequência que você quer treinar. A banda repete até você parar.')}</Texto>
        <Campo value={texto} onChangeText={escrever} placeholder={tr('Ex.: G D/F# Em C')} accessibilityLabel={tr('Sequência de acordes')} autoCorrect={false} autoCapitalize="none" />
        <Fila><Acao titulo={verProntas ? tr('Fechar as prontas') : tr('Escolher uma pronta')} aoTocar={() => setVerProntas(!verProntas)} /></Fila>
        {verProntas && (
          <>
            <SeletorTom valor={tomDasProntas} aoMudar={setTomDasProntas} />
            <Fila>
              {sequenciasProntas(tomDasProntas).map((q) => q.join(' ')).map((q) => <Acao key={q} titulo={q} rotulo={tr('Usar {0}', q)} aoTocar={() => { escrever(q); setVerProntas(false); }} />)}
            </Fila>
          </>
        )}
        {naoEntendi.length > 0 && <Aviso>{tr('Não entendi: {0}. Vou tocar sem {1}.', naoEntendi.join(', '), naoEntendi.length > 1 ? tr('eles') : tr('ele'))}</Aviso>}
        <Texto suave>{COMO_DIVIDIR}</Texto>
        {escritos.length === MAXIMO_DE_ACORDES && <Texto suave>{tr('Vão até {0} compassos por vez.', MAXIMO_DE_ACORDES)}</Texto>}
        {acordes.length > 0 && (
          <Fila>
            <Acao titulo={tr('Descer meio tom')} aoTocar={() => escrever(mudarTomDaSequencia(texto, -1))} />
            <Acao titulo={tr('Subir meio tom')} aoTocar={() => escrever(mudarTomDaSequencia(texto, 1))} />
          </Fila>
        )}
        {capo && (
          <>
            <Pilulas valor={comCapo ? 'com' : 'sem'} aoEscolher={(v) => setComCapo(v === 'com')} opcoes={[{ valor: 'sem', rotulo: tr('Sem capotraste') }, { valor: 'com', rotulo: tr('Capotraste na casa {0}', capo.casa) }]} />
            <Texto suave>{comCapo ? tr('Formas do violão, com o capotraste na casa {0}. Teclado e baixo tocam {1}.', capo.casa, [...new Set(acordes)].join(', ')) : tr('Mais fácil no violão com capotraste na casa {0}: {1}.', capo.casa, capo.semPestana ? tr('sem pestana') : tr('com menos pestana'))}</Texto>
          </>
        )}
        <ControleBpm bpm={bpm} aoMudar={setBpm} />
        <EscolherCompasso valor={tipo} aoEscolher={setTipo} />
        <EscolherJeito valor={jeito} compasso={tipo} aoEscolher={setJeito} />
        <EscolherParte fora={fora} aoEscolher={setFora} />
        {fora === 'baixo' && acordes.length > 0 && (
          <Fila><Acao titulo={tr('Ver uma linha de baixo para eles')} aoTocar={() => { setTocando(false); router.push({ pathname: '/linha-de-baixo', params: { acordes: paraAbrir, bpm: String(bpm), compasso: tipo } }); }} /></Fila>
        )}
        {fora === 'acordes' && acordes.length > 0 && (
          <Fila>
            <Acao titulo={tr('Ver as duas mãos no teclado')} aoTocar={() => { setTocando(false); router.push({ pathname: '/acompanhar-no-teclado', params: { acordes: paraAbrir, bpm: String(bpm), compasso: tipo } }); }} />
            <Acao titulo={tr('Ver a batida e o dedilhado no violão')} aoTocar={() => { setTocando(false); router.push({ pathname: '/violao-nos-acordes', params: { acordes: paraAbrir, bpm: String(bpm), compasso: tipo, ...(comCapo && { capo: 'sim' }) } }); }} />
            <Acao titulo={tr('Ver a guitarra nas cordas finas')} aoTocar={() => { setTocando(false); router.push({ pathname: '/guitarra-nos-acordes', params: { acordes: paraAbrir, bpm: String(bpm), compasso: tipo } }); }} />
          </Fila>
        )}
        <Texto suave>{temDividido(escritos) ? tr('Vezes que cada compasso se repete') : tr('Compassos em cada acorde')}</Texto>
        <Pilulas valor={cada} aoEscolher={setCada} opcoes={COMPASSOS.map((v) => ({ valor: v, rotulo: v }))} />
        <EscolherSubida sobe={sobe} aoEscolher={setSobe} />
        <Botao variante="ambar" titulo={tocando ? tr('Parar a banda') : tr('Tocar a banda')} onPress={alternar} desabilitado={!acordes.length} />
        {semSom && <Aviso>{tr('Este aparelho não conseguiu tocar o som.')}</Aviso>}
        {sobe > 0 && vez && <Texto forte>{tr('Agora em {0} BPM.', vez.bpm)}</Texto>}
        {acordes.length > 0 && <AcordesNaVez acordes={naMao} daVez={daVez} />}
        <GuardarSequencia atual={acordes.length ? { acordes: paraAbrir, bpm, compasso: tipo, cada, ...(jeito !== 'comum' && { jeito }) } : null}
          aoAbrir={(s) => { escrever(s.acordes); setBpm(s.bpm); setTipo(s.compasso); setCada(s.cada); setJeito(s.jeito ?? 'comum'); }} />
      </Cartao>
      {agora && (
        <Cartao titulo={agora}>
          <Texto forte>{depois ? tr('Depois vem {0}.', depois) : fraseDaContagem(tipo)}</Texto>
          <ComoSeFaz acorde={agora} mudo />
        </Cartao>
      )}
    </>
  );
}
