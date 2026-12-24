import { tr } from '@/lib/idioma';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Acao, Aviso } from '../musicas/campos-musica';
import { cores, espaco, fontes, raio } from '../tema';
import { medirAtraso, type MedidaDoAtraso } from './atraso';
import { guardarAtraso, useAtrasoDoSom } from './atraso-do-som';
import { audio, tocarNota } from './som';

const SO_WEB = { cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as object;
/** 80 BPM: devagar o bastante para um clique muito atrasado não se confundir com o seguinte. */
const INTERVALO = 750;
const PREPARO = 4;
const CLIQUES = 12;
const ANTES = 600;

const RESULTADO: Record<MedidaDoAtraso['tipo'], (ms: number) => string> = {
  atrasa: (ms) => tr('Pronto. O som chega {0} ms atrasado, e os exercícios de tempo já descontam isso.', ms),
  'na-hora': () => tr('O som chega na hora. Não precisa de ajuste.'),
  torto: () => tr('As batidas ficaram longe umas das outras e não deu para medir. Tente de novo, só seguindo o clique.'),
  poucos: () => tr('Foram poucas batidas para medir. Bata uma vez em cada clique, até o fim.'),
};

/** Medir o atraso do fone: a pessoa bate junto com o clique, e o app vê quanto depois ela ouviu. */
function Medir() {
  const atual = useAtrasoDoSom();
  const [numero, setNumero] = useState<number | null>(null);
  const [texto, setTexto] = useState('');
  const [semSom, setSemSom] = useState(false);
  const toques = useRef<number[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const calar = useRef<(() => void) | null>(null);
  const medindo = numero !== null;

  const parar = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; calar.current?.(); calar.current = null; }, []);
  useEffect(() => parar, [parar]);
  const bater = useCallback(() => { toques.current.push(performance.now()); }, []);
  useEffect(() => {
    if (!medindo || typeof window === 'undefined' || !window.addEventListener) return;
    const aoApertar = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      e.preventDefault();
      if (!e.repeat) bater();
    };
    window.addEventListener('keydown', aoApertar);
    return () => window.removeEventListener('keydown', aoApertar);
  }, [medindo, bater]);

  const comecar = () => {
    parar();
    const todos = Array.from({ length: PREPARO + CLIQUES }, (_, i) => i);
    const ctx = audio();
    if (!ctx) return setSemSom(true);
    // Hora exata de cada som: `tocarSons` dá uma folga própria, que entraria na medida.
    const inicio = performance.now() + ANTES + PREPARO * INTERVALO;
    const paradas = todos.map((i) => tocarNota(i % 4 === 0 ? 96 : 89, 0.12, ctx.currentTime + (ANTES + i * INTERVALO) / 1000, 0.3));
    calar.current = () => paradas.forEach((p) => p());
    toques.current = [];
    setTexto('');
    setNumero(0);
    // A tela não marca cada clique: seguir o número daria o tempo do app, e não o do ouvido.
    timers.current.push(setTimeout(() => setNumero(1), ANTES + (PREPARO - 0.5) * INTERVALO));
    timers.current.push(setTimeout(() => {
      parar();
      const { tipo, ms } = medirAtraso(toques.current, inicio, INTERVALO, CLIQUES);
      if (tipo === 'atrasa' || tipo === 'na-hora') guardarAtraso(ms);
      setTexto(RESULTADO[tipo](ms));
      setNumero(null);
    }, ANTES + (PREPARO + CLIQUES) * INTERVALO));
  };

  if (medindo) {
    return (
      <>
        <View role="button" aria-label={tr('Bater')} style={[estilos.pele, SO_WEB]} onPointerDown={(e) => { e.preventDefault?.(); bater(); }}>
          <Text style={estilos.dica} accessibilityLiveRegion="polite">{numero ? tr('Bata junto com o clique') : tr('Escute o clique')}</Text>
        </View>
        <Texto suave>{tr('Toque aqui ou na barra de espaço. Siga só o ouvido.')}</Texto>
        <Botao secundario titulo={tr('Parar')} onPress={() => { parar(); setNumero(null); }} />
      </>
    );
  }
  return (
    <>
      <Texto suave>{tr('Fone e caixa sem fio atrasam o som. Coloque o que você usa para treinar e bata junto com 12 cliques.')}</Texto>
      <View accessibilityLiveRegion="polite">{!!texto && <Texto forte>{texto}</Texto>}</View>
      {!texto && atual > 0 && <Texto forte>{tr('Ajuste ligado: {0} ms.', atual)}</Texto>}
      {semSom && <Aviso>{tr('Este aparelho não toca o clique aqui.')}</Aviso>}
      <Botao secundario titulo={atual || texto ? tr('Medir de novo') : tr('Medir o atraso')} onPress={comecar} />
      {atual > 0 && <Botao secundario titulo={tr('Tirar o ajuste')} onPress={() => { guardarAtraso(0); setTexto(tr('Ajuste desligado.')); }} />}
    </>
  );
}

export const CartaoAjusteDoSom = () => <Cartao titulo={tr('Atraso do fone sem fio')}><Medir /></Cartao>;

/**
 * Uma linha no exercício de tempo. Com ajuste ligado aparece sempre, porque sem o fone ele estraga a nota;
 * sem ajuste, só depois de uma nota baixa.
 */
export function AvisoDoAtraso({ nota }: { nota?: number | null }) {
  const atual = useAtrasoDoSom();
  const [aberto, setAberto] = useState(false);
  if (aberto) {
    return (
      <View style={estilos.caixa}>
        <Medir />
        <Acao titulo={tr('Fechar')} aoTocar={() => setAberto(false)} />
      </View>
    );
  }
  if (!atual && (nota ?? 100) >= 80) return null;
  return (
    <View style={estilos.linha}>
      <Text style={estilos.texto}>{atual ? tr('Ajuste do fone ligado: {0} ms.', atual) : tr('Usa fone sem fio? O som dele chega atrasado e baixa a nota.')}</Text>
      <Acao titulo={atual ? tr('Mudar') : tr('Ajustar')} rotulo={atual ? tr('Mudar o ajuste do fone') : tr('Ajustar o atraso do fone')} aoTocar={() => setAberto(true)} />
    </View>
  );
}

const estilos = StyleSheet.create({
  pele: { minHeight: 130, borderRadius: 24, backgroundColor: cores.primaria, alignItems: 'center', justifyContent: 'center', padding: 12 },
  dica: { fontFamily: fontes.textoForte, fontSize: 18, color: cores.sobrePrimaria, textAlign: 'center' },
  caixa: { gap: espaco.p, padding: espaco.p, borderRadius: raio.cartao, borderWidth: 2, borderColor: cores.campoBorda },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  texto: { flex: 1, fontFamily: fontes.textoMedio, fontSize: 14, color: cores.textoSuave },
});
