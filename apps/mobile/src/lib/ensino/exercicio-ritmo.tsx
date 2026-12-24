import { tr } from '@/lib/idioma';
import { type ExercicioRitmo, type FiguraRitmo, inicios, type RitmoParaRepetir } from '@mgb/contratos';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Aviso } from '../musicas/campos-musica';
import { cores, espaco, fontes, raio } from '../tema';
import { TicoDiz } from '../tico';
import { AvisoDoAtraso } from './ajuste-do-som';
import type { Golpes } from './avaliacao';
import { medida } from './compasso';
import { legenda, retornoDoRitmo, sonsDoRitmo } from './ler-ritmo';
import { CompassoEscrito, FiguraPequena } from './partitura-ritmo';
import { audio, tocarSons } from './som';
import { PeleDoRitmo, useTomada } from './tomada-de-ritmo';
import { ToquesNoTempo } from './toques-no-tempo';

type De<T extends ExercicioRitmo['tipo']> = Extract<ExercicioRitmo, { tipo: T }>;
/** `aoTerminar` recebe nulo quando a pessoa pula. */
interface Props<T extends ExercicioRitmo['tipo']> { ex: De<T>; titulo: string; ultimo: boolean; aoTerminar: (nota: number | null) => void }

const proximo = (ultimo: boolean) => (ultimo ? tr('Ver resultado') : tr('Próximo'));

/** Ler o ritmo escrito e tocar no tempo, com o dedo ou a barra de espaço. */
export function LerETocar({ ex, titulo, ultimo, aoTerminar }: Props<'tocar'>) {
  const { fase, numero, compassoAtual, cliques, feito, desenho, melhor, semSom, total, tocar, comecar, ouvir } = useTomada(ex);
  return (
    <Cartao titulo={titulo}>
      <Texto forte>{tr('Leia e toque no tempo')}</Texto>
      <RitmoEscrito {...ex} feito={feito} atual={compassoAtual} />
      {fase === 'parado' && !feito && (
        <View style={estilos.legenda}>
          {legenda(ex.compassos.flat(), ex.compasso).map((l) => (
            <View key={l.texto} style={estilos.linhaLegenda}><FiguraPequena figura={l.figura} /><Text style={estilos.textoLegenda}>{l.texto}</Text></View>
          ))}
        </View>
      )}
      {fase !== 'parado' && <PeleDoRitmo fase={fase} numero={numero} tocar={tocar} />}
      {semSom && <Aviso>{tr('Este aparelho não toca o clique aqui. Siga o número que aparece na contagem.')}</Aviso>}
      {fase === 'parado' && feito && <Retorno feito={feito} texto={retornoDoRitmo(feito, total)} />}
      {fase === 'parado' && <ToquesNoTempo toques={desenho} />}
      {fase === 'parado' && <AvisoDoAtraso nota={feito?.nota} />}
      {fase === 'parado' && <Botao variante={feito ? 'secundario' : 'primario'} titulo={feito ? tr('Tentar de novo') : tr('Começar ({0} cliques antes)', cliques)} onPress={comecar} />}
      {fase === 'parado' && feito && (
        <>
          <Botao secundario titulo={tr('Ouvir como é')} onPress={ouvir} />
          <Botao titulo={proximo(ultimo)} onPress={() => aoTerminar(melhor)} />
        </>
      )}
    </Cartao>
  );
}

function RitmoEscrito({ compasso, compassos, feito, atual = null }: Pick<De<'tocar'>, 'compasso'> & { compassos: FiguraRitmo[][]; feito: Golpes | null; atual?: number | null }) {
  let de = 0;
  return (
    <View>
      {compassos.map((figuras, i) => {
        const quantas = inicios(figuras).length;
        const desvios = feito?.desvios.slice(de, de + quantas);
        de += quantas;
        return <CompassoEscrito key={i} figuras={figuras} compasso={compasso} mostrarFormula={i === 0} fim={i === compassos.length - 1}
          desvios={desvios} apagado={atual !== null && atual !== i} />;
      })}
    </View>
  );
}

const Retorno = ({ feito: { nota }, texto }: { feito: Golpes; texto: string }) => (
  <View accessibilityLiveRegion="polite" style={{ gap: espaco.p }}>
    <TicoDiz humor={nota >= 80 ? 'animado' : 'desconfiado'}>{tr('Nota {0}. {1}', nota, texto)}</TicoDiz>
    <Texto suave>{tr('✓ no tempo, ← adiantada, → atrasada, ○ faltou. Vale a sua melhor nota.')}</Texto>
  </View>
);

/** Ouvir um ritmo e responder logo em seguida, sem parar o pulso. O escrito só aparece depois: antes, viraria leitura. */
export function OuvirERepetir({ ex, titulo, ultimo, aoTerminar }: { ex: RitmoParaRepetir; titulo: string; ultimo: boolean; aoTerminar: (nota: number | null) => void }) {
  const { fase, numero, cliques, feito, desenho, melhor, semSom, total, tocar, comecar, ouvir } = useTomada({ ...ex, comChamada: true });
  const tamanho = ex.compassos.length === 1 ? tr('um compasso') : tr('dois compassos');
  return (
    <Cartao titulo={titulo}>
      <Texto forte>{tr('Ouça o ritmo e repita em seguida')}</Texto>
      <Texto suave>{tr('Em {0}: {1} cliques, {2} do app e {3} seu{4}, sem parar.', ex.compasso, cliques, tamanho, tamanho, ex.compassos.length === 1 ? '' : tr('s'))}</Texto>
      {fase !== 'parado' && <PeleDoRitmo fase={fase} numero={numero} tocar={tocar} />}
      {semSom && (
        <>
          <Aviso>{tr('Este aparelho não toca o som aqui. Abra o app no navegador para fazer este exercício.')}</Aviso>
          <Botao secundario titulo={tr('Pular')} onPress={() => aoTerminar(null)} />
        </>
      )}
      {fase === 'parado' && feito && (
        <>
          <RitmoEscrito {...ex} feito={feito} />
          <Retorno feito={feito} texto={retornoDoRitmo(feito, total, 'Repetiu')} />
          <ToquesNoTempo toques={desenho} />
        </>
      )}
      {fase === 'parado' && !semSom && <AvisoDoAtraso nota={feito?.nota} />}
      {fase === 'parado' && !semSom && <Botao variante={feito ? 'secundario' : 'primario'} titulo={feito ? tr('Tentar de novo') : tr('Começar')} onPress={comecar} />}
      {fase === 'parado' && feito && (
        <>
          <Botao secundario titulo={tr('Só ouvir')} onPress={ouvir} />
          <Botao titulo={proximo(ultimo)} onPress={() => aoTerminar(melhor)} />
        </>
      )}
    </Cartao>
  );
}

const MARCA = { certa: '✓', errada: '✕' };

/** Ouvir um compasso e achar qual dos três escritos tocou. */
export function OuvirEAchar({ ex, titulo, ultimo, aoTerminar }: Props<'ouvir'>) {
  const [ouviu, setOuviu] = useState(false);
  const [semSom, setSemSom] = useState(false);
  const [resposta, setResposta] = useState<number | null>(null);
  const parar = useRef<(() => void) | null>(null);
  useEffect(() => () => parar.current?.(), []);

  const ouvir = (opcao: number) => {
    parar.current?.();
    const ctx = audio();
    if (!ctx) return setSemSom(true);
    const m = medida(ex.compasso);
    const porPasso = 60 / ex.bpm / m.passosPorTempo;
    // Um compasso de contagem situa o ouvido; sem ele não dá para saber onde fica o 1.
    const espera = m.passosPorCompasso * porPasso;
    parar.current = tocarSons([
      ...Array.from({ length: m.passosPorCompasso * 2 }, (_, i) => i).flatMap((i) => {
        const som = m.clique(i);
        return som ? [{ nota: som === 'forte' ? 96 : 89, em: i * porPasso, dura: 0.12, volume: 0.1 }] : [];
      }),
      ...sonsDoRitmo(ex.opcoes[opcao]!, ex.compasso, ex.bpm).map((s) => ({ ...s, em: s.em + espera })),
    ]);
    setOuviu(true);
  };

  return (
    <Cartao titulo={titulo}>
      <Texto forte>{tr('Qual destes ritmos tocou?')}</Texto>
      <Texto suave>{tr('Primeiro vem um compasso só de contagem, depois o ritmo.')}</Texto>
      <Botao variante="ambar" titulo={ouviu ? tr('Ouvir de novo') : tr('Ouvir')} onPress={() => ouvir(ex.certa)} />
      {semSom && (
        <>
          <Aviso>{tr('Este aparelho não toca o som aqui. Abra o app no navegador para fazer este exercício.')}</Aviso>
          <Botao secundario titulo={tr('Pular')} onPress={() => aoTerminar(null)} />
        </>
      )}
      {ex.opcoes.map((figuras, i) => {
        const sinal = resposta === null ? null : i === ex.certa ? 'certa' as const : i === resposta ? 'errada' as const : null;
        const estado = sinal === 'certa' ? ', a certa' : sinal === 'errada' ? tr(', a sua resposta, errada') : '';
        return (
          <Pressable key={i} accessibilityRole="button" disabled={!ouviu} aria-disabled={!ouviu}
            accessibilityLabel={tr('{0}Ritmo {1}{2}', resposta === null ? '' : tr('Ouvir '), i + 1, estado)}
            onPress={() => (resposta === null ? setResposta(i) : ouvir(i))}
            style={({ pressed }) => [estilos.opcao, !ouviu && { opacity: 0.6 }, sinal && estilos[sinal], pressed && { backgroundColor: cores.primariaClara }]}>
            <View style={{ flex: 1 }}><CompassoEscrito figuras={figuras} compasso={ex.compasso} mostrarFormula /></View>
            {sinal && <Text style={[estilos.marca, { color: sinal === 'certa' ? cores.certo : cores.alerta }]}>{MARCA[sinal]}</Text>}
          </Pressable>
        );
      })}
      {resposta !== null && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <Texto forte>{resposta === ex.certa ? tr('Isso! Era esse mesmo.') : tr('Quase. Era o ritmo {0}.', ex.certa + 1)}</Texto>
          <Texto suave>{tr('Toque em cada um para comparar o som.')}</Texto>
          <Botao titulo={proximo(ultimo)} onPress={() => aoTerminar(resposta === ex.certa ? 100 : 0)} />
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  legenda: { gap: 4 },
  linhaLegenda: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  textoLegenda: { flexShrink: 1, fontFamily: fontes.textoMedio, fontSize: 15, color: cores.texto },
  opcao: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, padding: 8, borderRadius: raio.cartao, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  certa: { borderColor: cores.certo },
  errada: { borderColor: cores.alerta },
  marca: { fontFamily: fontes.textoForte, fontSize: 18 },
});
