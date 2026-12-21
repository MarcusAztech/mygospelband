import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cores, espaco, fontes, raio } from './tema';

export const NOTAS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
const SOLFEJO: Record<string, string> = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };

/** Lê "F#m" → { nota: 'F#', menor: true }. Texto que não é tom conhecido volta como nulo. */
export function lerTom(tom: string): { nota: string; menor: boolean } | null {
  const m = /^([A-G](?:#|b)?)(m?)$/.exec(tom.trim());
  if (!m) return null;
  const equivalentes: Record<string, string> = { Db: 'C#', 'D#': 'Eb', Gb: 'F#', 'G#': 'Ab', 'A#': 'Bb' };
  return { nota: equivalentes[m[1]!] ?? m[1]!, menor: m[2] === 'm' };
}

/**
 * Tom escolhido por toque: Maior/Menor e as 12 notas. O valor continua sendo texto
 * curto ("G", "F#m"), igual ao que a API já guarda.
 */
export function SeletorTom({ valor, aoMudar, compacto = false, rotulo = 'Tom' }: {
  valor: string; aoMudar: (tom: string) => void; compacto?: boolean; rotulo?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const atual = lerTom(valor);
  // Sem tom escolhido ainda, Maior/Menor só muda a grade; o valor sai ao tocar a nota.
  const [modoMenor, setModoMenor] = useState(false);
  const menor = atual?.menor ?? modoMenor;
  const escolher = (nota: string, m: boolean) => { aoMudar(nota + (m ? 'm' : '')); };

  return (
    <View style={{ gap: espaco.p }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${rotulo}: ${valor || 'sem tom'}. Toque para escolher`}
        onPress={() => setAberto((a) => !a)} style={[estilos.chip, compacto && estilos.chipCompacto, !!valor && estilos.chipCheio]}>
        <Text style={[estilos.textoChip, !!valor && { color: cores.primariaTexto }]}>{valor || (compacto ? 'Tom' : `${rotulo}: escolher`)}</Text>
      </Pressable>
      {aberto && (
        <View style={estilos.painel}>
          <View style={estilos.modo}>
            {[false, true].map((m) => (
              <Pressable key={String(m)} accessibilityRole="button" accessibilityState={{ selected: menor === m }}
                onPress={() => { setModoMenor(m); if (atual) escolher(atual.nota, m); }}
                style={[estilos.botaoModo, menor === m && estilos.modoAtivo]}>
                <Text style={[estilos.textoModo, menor === m && { color: cores.sobrePrimaria }]}>{m ? 'Menor' : 'Maior'}</Text>
              </Pressable>
            ))}
          </View>
          <View style={estilos.grade}>
            {NOTAS.map((n) => {
              const ativa = atual?.nota === n;
              return (
                <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n}${menor ? ' menor' : ''}`}
                  accessibilityState={{ selected: ativa }}
                  onPress={() => { escolher(n, menor); setAberto(false); }} style={[estilos.nota, ativa && estilos.notaAtiva]}>
                  <Text style={[estilos.textoNota, ativa && { color: cores.sobrePrimaria }]}>{n + (menor ? 'm' : '')}</Text>
                  {SOLFEJO[n] && <Text style={[estilos.solfejo, ativa && { color: cores.sobrePrimariaSuave }]}>{SOLFEJO[n]}</Text>}
                </Pressable>
              );
            })}
          </View>
          {!!valor && (
            <Pressable accessibilityRole="button" onPress={() => { aoMudar(''); setAberto(false); }}>
              <Text style={estilos.limpar}>Sem tom</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  chip: { alignSelf: 'flex-start', borderWidth: 2, borderColor: cores.campoBorda, borderRadius: raio.pilula,
    paddingHorizontal: 16, paddingVertical: 10, backgroundColor: cores.cartao },
  chipCompacto: { paddingHorizontal: 10, paddingVertical: 6, minWidth: 56, alignItems: 'center' },
  chipCheio: { borderColor: cores.primariaClara, backgroundColor: cores.primariaFundo },
  textoChip: { fontFamily: fontes.textoForte, color: cores.textoSuave, fontSize: 15 },
  painel: { gap: espaco.p, padding: espaco.p, borderRadius: 18, backgroundColor: cores.primariaFundo },
  modo: { flexDirection: 'row', backgroundColor: cores.cartao, borderRadius: raio.pilula, padding: 4, alignSelf: 'flex-start' },
  botaoModo: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: raio.pilula },
  modoAtivo: { backgroundColor: cores.primaria },
  textoModo: { fontFamily: fontes.textoForte, color: cores.texto },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  nota: { width: 52, height: 52, borderRadius: 14, backgroundColor: cores.cartao, alignItems: 'center', justifyContent: 'center' },
  notaAtiva: { backgroundColor: cores.primaria },
  textoNota: { fontFamily: fontes.titulo, fontSize: 16, color: cores.texto },
  solfejo: { fontFamily: fontes.textoMedio, fontSize: 10, color: cores.textoSuave },
  limpar: { fontFamily: fontes.textoForte, color: cores.alerta, paddingVertical: 4 },
});
