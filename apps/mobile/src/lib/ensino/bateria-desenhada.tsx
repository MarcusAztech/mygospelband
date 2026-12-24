import { tr } from '@/lib/idioma';
import { type Exercicio, PecaBateria } from '@mgb/contratos';
import { type DimensionValue, StyleSheet, Text, View } from 'react-native';
import { cores, fontes } from '../tema';
import { NOME_PECA, TECLAS } from './bateria';
import { pecasDoPasso } from './pecas-do-passo';
import { tocarPeca } from './som';

const SO_WEB = { cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as object;
/** Vista de quem está sentado no banco, num quadro de 320 por 184: centro e raio de cada peça. */
const LUGAR: Record<PecaBateria, { x: number; y: number; r: number }> = {
  bumbo: { x: 178, y: 48, r: 46 },
  chimbal: { x: 50, y: 88, r: 42 },
  caixa: { x: 128, y: 138, r: 42 },
  prato: { x: 272, y: 84, r: 46 },
};
const porCento = (n: number, de: number) => `${(n / de) * 100}%` as DimensionValue;
const ouvir = (peca: PecaBateria) => { tocarPeca(peca); };

/** A bateria com as peças da vez acesas e a mão de cada uma. Tocar numa peça faz ela soar. */
export function BateriaDesenhada({ ex, compasso, passo, aoTocar = ouvir, comTeclas }: {
  ex: Extract<Exercicio, { tipo: 'levada' }>; compasso: number; /** Nulo com a levada parada. */ passo: number | null;
  aoTocar?: (peca: PecaBateria) => void; /** Escreve a tecla do computador de cada peça. */ comTeclas?: boolean;
}) {
  const usadas = new Set(ex.golpes.map((g) => g.peca));
  const agora = pecasDoPasso(ex, compasso, passo);
  return (
    <View role="group" aria-label={tr('Bateria, vista de quem toca')} style={estilos.quadro}>
      {PecaBateria.options.map((p) => {
        const { x, y, r } = LUGAR[p];
        const metal = p === 'chimbal' || p === 'prato';
        const acesa = passo !== null && p in agora;
        const cor = acesa ? cores.sobreAmbar : usadas.has(p) ? cores.primariaTexto : cores.textoSuave;
        return (
          <View key={p} role="button" aria-label={NOME_PECA[p]} onPointerDown={(e) => { e.preventDefault?.(); aoTocar(p); }}
            style={[estilos.peca, { left: porCento(x - r, 320), top: porCento(y - r, 184), width: porCento(2 * r, 320) }, usadas.has(p) && estilos.usada, metal && estilos.metal, acesa && estilos.acesa, SO_WEB]}>
            <View style={[estilos.dentro, { borderColor: cor }, metal && estilos.cupula]} />
            <Text style={[estilos.nome, { color: cor }]}>{NOME_PECA[p]}</Text>
            <Text style={[estilos.mao, { color: cor }]}>{agora[p] || ' '}</Text>
            {comTeclas && <Text style={[estilos.tecla, { color: cor }]}>{tr('tecla {0}', TECLAS[p])}</Text>}
          </View>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  quadro: { width: '100%', maxWidth: 400, aspectRatio: 320 / 184, alignSelf: 'center' },
  peca: { position: 'absolute', aspectRatio: 1, borderRadius: 999, borderWidth: 4, borderColor: cores.linha, backgroundColor: cores.neutroSuave, alignItems: 'center', justifyContent: 'center' },
  usada: { backgroundColor: cores.primariaClara, borderColor: cores.primaria },
  metal: { borderWidth: 2 },
  acesa: { backgroundColor: cores.ambar, borderColor: cores.ambarDegrau },
  // O aro de dentro: a pele do tambor, ou a cúpula do prato.
  dentro: { position: 'absolute', left: '6%', right: '6%', top: '6%', bottom: '6%', borderRadius: 999, borderWidth: 1, opacity: 0.35 },
  cupula: { left: '9%', right: '9%', top: '9%', bottom: '9%' },
  nome: { fontFamily: fontes.titulo, fontSize: 14 },
  mao: { fontFamily: fontes.tituloForte, fontSize: 16, lineHeight: 19 },
  tecla: { fontFamily: fontes.textoMedio, fontSize: 11 },
});
