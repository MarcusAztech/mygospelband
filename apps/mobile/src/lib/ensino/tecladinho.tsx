import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { cores, fontes } from '../tema';
import { nomeNota } from './avaliacao';

/*
 * Tecladinho na tela: mostra onde tocar e serve de teclado para quem não tem MIDI.
 * Alvo em índigo claro, acertada em verde, errada em laranja.
 */

// Só existem no navegador: sem seleção de texto nem rolagem ao tocar na tecla.
const SO_WEB = { cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as object;

const PRETAS = new Set([1, 3, 6, 8, 10]);
const ehPreta = (n: number) => PRETAS.has(((n % 12) + 12) % 12);

/** Faixa que cabe as notas do exercício: de um Dó até, no mínimo, uma oitava acima. */
export function faixaPara(notas: number[]): [number, number] {
  const min = Math.min(...notas), max = Math.max(...notas);
  const inicio = min - (((min % 12) + 12) % 12);
  let fim = Math.max(max + 2, inicio + 12);
  while (ehPreta(fim)) fim++;
  return [inicio, fim];
}

export function Tecladinho({ de, ate, alvo, acertadas, errada, aoTocar, aoSoltar }: {
  de: number; ate: number; alvo: number[]; acertadas: number[]; errada: number | null;
  aoTocar: (nota: number) => void; aoSoltar: (nota: number) => void;
}) {
  const presas = useRef(new Set<number>());
  const tocar = (n: number) => { presas.current.add(n); aoTocar(n); };
  const soltar = (n: number) => { if (presas.current.delete(n)) aoSoltar(n); };
  const brancas: number[] = [];
  for (let n = de; n <= ate; n++) if (!ehPreta(n)) brancas.push(n);
  const largura = 100 / brancas.length;

  const cor = (n: number, preta: boolean) => {
    if (n === errada) return cores.alerta;
    if (acertadas.includes(n)) return cores.certo;
    if (alvo.includes(n)) return preta ? cores.primaria : cores.primariaClara;
    return preta ? cores.texto : '#FFFFFF';
  };

  const tecla = (n: number, preta: boolean, estilo: object) => (
    // Eventos de ponteiro direto na tecla: o Pressable perde toques muito rápidos, comuns em teclado.
    <View key={n} role="button" aria-label={`${nomeNota(n)}${n === 60 ? ' central' : ''}`}
      onPointerDown={(e) => { e.preventDefault?.(); tocar(n); }} onPointerUp={() => soltar(n)} onPointerLeave={() => soltar(n)}
      style={[preta ? estilos.preta : estilos.branca, SO_WEB, estilo, { backgroundColor: cor(n, preta) }]}>
      {!preta && (n % 12 === 0 || alvo.includes(n)) && (
        <Text style={[estilos.rotulo, alvo.includes(n) && { color: cores.primariaTexto }]}>{nomeNota(n)}</Text>
      )}
    </View>
  );

  return (
    <View style={estilos.caixa} accessibilityLabel="Teclado na tela">
      <View style={estilos.linha}>
        {brancas.map((n) => tecla(n, false, {}))}
      </View>
      {brancas.map((n, i) => (n + 1 <= ate && ehPreta(n + 1)
        ? tecla(n + 1, true, { left: `${(i + 1) * largura - largura * 0.3}%`, width: `${largura * 0.6}%` })
        : null))}
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { height: 150, position: 'relative', borderRadius: 16, overflow: 'hidden', backgroundColor: cores.texto, padding: 4 },
  linha: { flexDirection: 'row', flex: 1, gap: 2 },
  branca: { flex: 1, borderRadius: 8, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 8 },
  preta: { position: 'absolute', top: 4, height: '58%', borderRadius: 6, zIndex: 2 },
  rotulo: { fontFamily: fontes.textoForte, fontSize: 11, color: cores.textoSuave },
});
