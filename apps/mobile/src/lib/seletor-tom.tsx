import { tr } from '@/lib/idioma';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cores, espaco, fontes, raio } from './tema';
import { lerTom, NOTAS } from './tom';
import { pressionado } from '@/lib/acessivel';

const SOLFEJO: Record<string, string> = { C: tr('Dó'), D: tr('Ré'), E: tr('Mi'), F: tr('Fá'), G: tr('Sol'), A: tr('Lá'), B: tr('Si') };

/**
 * Tom escolhido por toque: Maior/Menor e as 12 notas. O valor continua sendo texto
 * curto ("G", "F#m"), igual ao que a API já guarda.
 */
export function SeletorTom({ valor, aoMudar, compacto = false, rotulo = tr('Tom') }: {
  valor: string; aoMudar: (tom: string) => void; compacto?: boolean; rotulo?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const atual = lerTom(valor);
  // Sem tom escolhido ainda, Maior/Menor só muda a grade; o valor sai ao tocar a nota.
  const [modoMenor, setModoMenor] = useState(false);
  const menor = atual?.menor ?? modoMenor;
  const escolher = (nota: string, m: boolean) => { aoMudar(nota + (m ? 'm' : '')); };

  // Aberto, ocupa a linha toda; fechado, cabe ao lado de outros botões.
  return (
    <View style={[{ gap: espaco.p }, aberto && { width: '100%' }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('{0}: {1}. Toque para escolher', rotulo, valor || tr('sem tom'))}
        onPress={() => setAberto((a) => !a)} style={[estilos.chip, compacto && estilos.chipCompacto, !!valor && estilos.chipCheio]}>
        <Text style={[estilos.textoChip, !!valor && { color: cores.primariaTexto }]}>{valor ? `${rotulo}: ${valor}` : compacto ? rotulo : tr('{0}: escolher', rotulo)}</Text>
      </Pressable>
      {aberto && (
        <View style={estilos.painel}>
          <View style={estilos.modo}>
            {[false, true].map((m) => (
              <Pressable key={String(m)} accessibilityRole="button" {...pressionado(menor === m)}
                onPress={() => { setModoMenor(m); if (atual) escolher(atual.nota, m); }}
                style={[estilos.botaoModo, menor === m && estilos.modoAtivo]}>
                <Text style={[estilos.textoModo, menor === m && { color: cores.sobrePrimaria }]}>{m ? tr('Menor') : tr('Maior')}</Text>
              </Pressable>
            ))}
          </View>
          <View style={estilos.grade}>
            {NOTAS.map((n) => {
              const ativa = atual?.nota === n;
              return (
                <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n}${menor ? tr(' menor') : ''}`}
                  {...pressionado(ativa)}
                  onPress={() => { escolher(n, menor); setAberto(false); }} style={[estilos.nota, ativa && estilos.notaAtiva]}>
                  <Text style={[estilos.textoNota, ativa && { color: cores.sobrePrimaria }]}>{n + (menor ? 'm' : '')}</Text>
                  {SOLFEJO[n] && <Text style={[estilos.solfejo, ativa && { color: cores.sobrePrimariaSuave }]}>{SOLFEJO[n]}</Text>}
                </Pressable>
              );
            })}
          </View>
          {!!valor && (
            <Pressable accessibilityRole="button" onPress={() => { aoMudar(''); setAberto(false); }}>
              <Text style={estilos.limpar}>{tr('Sem tom')}</Text>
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
  chipCompacto: { paddingHorizontal: 12, paddingVertical: 6, minWidth: 56, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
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
