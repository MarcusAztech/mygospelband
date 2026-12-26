import { tr } from '@/lib/idioma';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { cores, fontes } from '../tema';
import { nomeNota } from './avaliacao';
import type { DedosNasTeclas } from './dedos-do-acorde';
import { peloTeclado } from './pelo-teclado';
import { estadoDaNota, rotuloNoDesenho, SINAL_NOTA } from './sinal';
import { ehPreta, type Fileira, fileirasDe } from './teclas';

/** Teclado é preto e branco nos dois temas: com a cor do texto, no escuro as pretas ficavam claras. */
const TECLA = { laca: '#0E0E12', feltro: '#8E1B2A', preta: '#17162B', branca: '#FBF8F0', rotulo: '#5E5B70' };

/*
 * Tecladinho na tela: mostra onde tocar e serve de teclado para quem não tem MIDI.
 * Alvo em índigo claro, acertada em verde, errada em laranja, cada uma com o seu sinal.
 */

// Só existem no navegador: sem seleção de texto nem rolagem ao tocar na tecla.
const SO_WEB = { cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as object;

/** Nome da oitava, para quem vê mais de uma fileira. */
function nomeDaOitava(de: number) {
  const n = Math.abs(de - 60) / 12;
  return n === 0 ? tr('Oitava do Dó central') : tr('{0} {1} do Dó central', n === 1 ? tr('Uma oitava') : `${n} oitavas`, de < 60 ? 'abaixo' : 'acima');
}

/** `notas`: todas as do exercício, para as teclas não mudarem de lugar no meio. */
export function Tecladinho({ notas, alvo, acertadas, errada, aoTocar, aoSoltar, nome = nomeNota, tonica, acesa, dedos, destaque = [] }: {
  notas: number[]; alvo: number[]; acertadas: number[]; errada: number | null;
  aoTocar: (nota: number) => void; aoSoltar: (nota: number) => void;
  nome?: (nota: number) => string;
  /** No desenho de uma escala, a nota (de 0 a 11) que dá nome a ela: leva um quadrado. */
  tonica?: number;
  /** O que as teclas de `alvo` são para o leitor de tela, quando não são para tocar agora. */
  acesa?: string;
  /** O número do dedo, no lugar do sinal, nas teclas de `alvo`. */
  dedos?: DedosNasTeclas | null;
  /** Com o acorde inteiro à vista, as teclas de `alvo` que soam agora: mudam de cor. */
  destaque?: number[];
}) {
  const presas = useRef(new Set<number>());
  const tocar = (n: number) => { presas.current.add(n); aoTocar(n); };
  const soltar = (n: number) => { if (presas.current.delete(n)) aoSoltar(n); };
  const [largura, setLargura] = useState(0);
  const fileiras = fileirasDe(notas, largura || Infinity);

  /** Fundo e texto de cada tecla. */
  const pintura = (estado: ReturnType<typeof estadoDaNota>, preta: boolean, destacada: boolean) => {
    if (estado === 'errada') return { fundo: cores.alerta, texto: cores.sobreAlerta };
    if (estado === 'certa') return { fundo: cores.certo, texto: cores.sobreCerto };
    if (estado === 'pedida' && destacada) return { fundo: cores.ambar, texto: cores.sobreAmbar };
    if (estado === 'pedida') return preta ? { fundo: cores.primaria, texto: cores.sobrePrimaria } : { fundo: cores.primariaClara, texto: cores.primariaTexto };
    return preta ? { fundo: TECLA.preta, texto: TECLA.branca } : { fundo: TECLA.branca, texto: TECLA.rotulo };
  };

  const tecla = (n: number, preta: boolean, estilo: object) => {
    const estado = estadoDaNota(n, { alvo, acertadas, errada });
    const { fundo, texto } = pintura(estado, preta, destaque.includes(n));
    return (
      // Eventos de ponteiro direto na tecla: o Pressable perde toques muito rápidos, comuns em teclado.
      <View key={n} role="button" tabIndex={0} {...(peloTeclado(() => tocar(n), () => soltar(n)) as object)} aria-label={rotuloNoDesenho(`${nome(n)}${n === 60 ? ' central' : ''}`, estado, n, tonica, acesa, dedos?.[n])}
        onPointerDown={(e) => { e.preventDefault?.(); tocar(n); }} onPointerUp={() => soltar(n)} onPointerLeave={() => soltar(n)}
        style={[preta ? estilos.preta : estilos.branca, SO_WEB, estilo, { backgroundColor: fundo }]}>
        {estado && <Text style={[estilos.sinal, { color: texto }]}>{n % 12 === tonica ? `■${(estado === 'pedida' && dedos?.[n]) || ''}` : (estado === 'pedida' && dedos?.[n]) || SINAL_NOTA[estado]}</Text>}
        {!preta && (n % 12 === 0 || estado) && (
          <Text style={[estilos.rotulo, { color: texto }]}>{nome(n)}</Text>
        )}
      </View>
    );
  };

  const fileira = ({ de, ate }: Fileira) => {
    const brancas: number[] = [];
    for (let n = de; n <= ate; n++) if (!ehPreta(n)) brancas.push(n);
    const larguraDaTecla = 100 / brancas.length;
    return (
      <View key={de} style={{ gap: 4 }}>
        {fileiras.length > 1 && <Text style={estilos.oitava}>{nomeDaOitava(de)}</Text>}
        <View style={[estilos.caixa, fileiras.length > 1 && estilos.baixa]}>
          <View style={estilos.feltro} />
          <View style={estilos.linha}>
            {brancas.map((n) => tecla(n, false, {}))}
          </View>
          {brancas.map((n, i) => (n + 1 <= ate && ehPreta(n + 1)
            ? tecla(n + 1, true, { left: `${(i + 1) * larguraDaTecla - larguraDaTecla * 0.3}%`, width: `${larguraDaTecla * 0.6}%` })
            : null))}
        </View>
      </View>
    );
  };

  return (
    <View style={{ gap: 8 }} accessibilityLabel={tr('Teclado na tela')} onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
      {fileiras.map(fileira)}
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { height: 170, position: 'relative', borderRadius: 8, overflow: 'hidden', backgroundColor: TECLA.laca, paddingTop: 12, paddingHorizontal: 4, paddingBottom: 6 },
  feltro: { position: 'absolute', top: 8, left: 0, right: 0, height: 4, backgroundColor: TECLA.feltro, zIndex: 3 },
  baixa: { height: 140 },
  oitava: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave },
  linha: { flexDirection: 'row', flex: 1, gap: 1.5 },
  branca: { flex: 1, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 8 },
  preta: { position: 'absolute', top: 12, height: '57%', borderBottomLeftRadius: 4, borderBottomRightRadius: 4, zIndex: 2, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 4 },
  rotulo: { fontFamily: fontes.textoForte, fontSize: 11 },
  sinal: { fontFamily: fontes.textoForte, fontSize: 13, lineHeight: 16 },
});
