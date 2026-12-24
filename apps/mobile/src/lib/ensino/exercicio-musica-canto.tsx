import { tr } from '@/lib/idioma';
import type { Exercicio } from '@mgb/contratos';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pilulas } from '../pilulas';
import { cores, fontes } from '../tema';
import { TicoDiz } from '../tico';
import { AvisoDoAtraso } from './ajuste-do-som';
import { BotaoAndamento, MapaAndando, NotasPorParte, useAndamento } from './andamento';
import { avaliarCantoMusica, nomeNota } from './avaliacao';
import type { Passada } from './exercicio-musica';
import { useMicrofone } from './microfone';
import { tocarNota } from './som';
import { escolherVozAguda, vozAguda } from './voz';

/** A música do começo ao fim para quem canta. O app ouve se cada nota segurada fica no tom; a melodia ele não conhece. */
export function ExercicioMusicaCanto({ ex, aoTerminar, aoAparelho, aoPassar }: {
  ex: Extract<Exercicio, { tipo: 'musica-canto' }>; aoTerminar: (nota: number) => void; aoAparelho: (a: string) => void; aoPassar?: (p: Passada) => void;
}) {
  const mic = useMicrofone();
  const andamento = useAndamento(ex);
  const { tocando, valendo } = andamento;
  const [fone, setFone] = useState<'sim' | 'nao'>('nao');
  const [aguda, setAguda] = useState(vozAguda);
  const [resultado, setResultado] = useState<ReturnType<typeof avaliarCantoMusica> | null>(null);
  const leituras = useRef<{ t: number; hz: number }[]>([]);
  const calar = useRef<(() => void)[]>([]);

  useEffect(() => {
    mic.ouvir((hz) => { if (hz !== null && valendo.current) leituras.current.push({ t: performance.now(), hz }); });
    return () => mic.ouvir(null);
  }, [mic.ouvir, valendo]);
  useEffect(() => () => calar.current.forEach((f) => f()), []);

  /** `ate` em tempos: quem para no meio é avaliado só até ali. */
  const encerrar = (ate: number) => {
    andamento.parar();
    calar.current.forEach((f) => f());
    calar.current = [];
    if (ate <= 0) return;
    const inicio = andamento.inicio.current;
    const fim = inicio + (ate * 60_000) / ex.bpm;
    const r = avaliarCantoMusica(ex.bpm, ex.partes.filter((p) => p.tempo < ate), ex.escala, inicio, leituras.current.filter((l) => l.t < fim), ate < ex.tempos);
    setResultado(r);
    aoPassar?.({ completa: ate >= ex.tempos, partes: r.porParte });
    aoTerminar(r.nota);
  };

  const comecar = async () => {
    if (!mic.ligado && !(await mic.ligar())) return;
    aoAparelho('microfone');
    leituras.current = [];
    setResultado(null);
    const tonica = ex.tonica + (aguda ? 12 : 0);
    // Na contagem, a tônica dá o tom. Com fone, ela segue soando com a quinta; sem fone, o microfone a ouviria como voz.
    andamento.comecar({ comClique: fone === 'sim', aoFim: () => encerrar(ex.tempos), aoCompasso: (compasso, quando) => {
      if (compasso >= 0 && fone === 'nao') return;
      const dura = andamento.segundosPorCompasso * (compasso < 0 ? 0.9 : 1);
      calar.current = (compasso < 0 ? [tonica] : [tonica, tonica + 7]).map((n) => tocarNota(n, dura, quando));
    } });
  };

  return (
    <View style={{ gap: 12 }}>
      <MapaAndando ex={ex} tempo={andamento.tempo} />
      <Text style={estilos.legenda}>
        {tocando ? tr('Você está em: {0}', mic.frequencia ? nomeNota(Math.round(69 + 12 * Math.log2(mic.frequencia / 440))) : '…')
          : tr('Tom {0}. Notas do tom: {1}.', ex.tom, ex.escala.map(nomeNota).join(', '))}
      </Text>
      {!tocando && (
        <>
          <Pilulas opcoes={[{ valor: 'grave', rotulo: tr('Voz grave') }, { valor: 'aguda', rotulo: tr('Voz aguda') }]} valor={aguda ? 'aguda' : 'grave'}
            aoEscolher={(v) => { escolherVozAguda(v === 'aguda'); setAguda(v === 'aguda'); }} />
          <Pilulas valor={fone} aoEscolher={setFone} opcoes={[{ valor: 'nao', rotulo: tr('Sem fone') }, { valor: 'sim', rotulo: tr('Estou de fone') }]} />
          <Text style={estilos.legenda}>
            {fone === 'sim' ? tr('Com fone, o tom e o clique tocam até o fim.') : tr('Sem fone, o tom toca só na contagem. Depois, siga a tela.')}
          </Text>
        </>
      )}
      {!!mic.erro && <Text style={estilos.erro}>{mic.erro}</Text>}
      {resultado && (
        <>
          <NotasPorParte partes={resultado.porParte} vazia={tr('não cantou')} />
          <TicoDiz humor={resultado.nota >= 80 ? 'animado' : 'desconfiado'}>{resultado.retorno}</TicoDiz>
        </>
      )}
      {!andamento.tocando && <AvisoDoAtraso />}
      <BotaoAndamento andamento={andamento} deNovo={!!resultado} aoComecar={comecar} aoParar={encerrar} />
      <Text style={estilos.legenda}>{tr('O som do microfone é analisado aqui no aparelho e não é gravado nem enviado.')}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  legenda: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.textoSuave, textAlign: 'center' },
  erro: { fontFamily: fontes.textoForte, color: cores.alerta },
});
