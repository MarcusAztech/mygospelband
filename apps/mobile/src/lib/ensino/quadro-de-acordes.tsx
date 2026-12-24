import { tr } from '@/lib/idioma';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cores, espaco, fontes, raio } from '../tema';
import type { Escritos } from './tirar-cifra';

interface Opcao { nome: string }

/** Os lugares da cifra, vazios ou escritos. `lugar` é o da vez; `conferidos` marca o que estava certo. */
export function LugaresDaCifra({ opcoes, certos, escritos, lugar, soando, conferidos, porLinha, desabilitado = false, aoTocar }: {
  opcoes: Opcao[]; certos: number[]; escritos: Escritos; lugar: number | null; soando: number | null; conferidos?: boolean[]; porLinha: 3 | 4; desabilitado?: boolean;
  /** `faz` completa o que o leitor de tela diz. */
  aoTocar: { faz: string; tocar: (i: number) => void };
}) {
  return (
    <View style={estilos.linha}>
      {certos.map((certa, i) => {
        const dito = escritos[i] ?? null;
        const nome = dito === null ? null : opcoes[dito]!.nome;
        const certo = conferidos?.[i];
        return (
          <Pressable key={i} accessibilityRole="button" disabled={desabilitado} aria-disabled={desabilitado} aria-current={lugar === i ? 'step' : undefined}
            accessibilityLabel={tr('{0}º acorde: {1}{2}. {3}', i + 1, nome ?? tr('vazio'), certo === undefined ? '' : certo ? tr(', certo') : tr(', era {0}', opcoes[certa]!.nome), aoTocar.faz)}
            onPress={() => aoTocar.tocar(i)}
            style={[estilos.lugar, { flexBasis: porLinha === 3 ? '30%' : '21%' }, desabilitado && { opacity: 0.5 }, lugar === i && estilos.daVez, soando === i && estilos.soando,
              certo === true && { borderColor: cores.certo }, certo === false && { borderColor: cores.alerta }]}>
            <Text style={estilos.nome}>{nome ?? '?'}</Text>
            {certo === true && <Text style={[estilos.marca, { color: cores.certo }]}>✓</Text>}
            {certo === false && <Text style={[estilos.marca, { color: cores.alerta }]}>{`✕ ${opcoes[certa]!.nome}`}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Os acordes que se pode escrever. */
export function EscolherAcorde({ opcoes, desabilitado = false, aoEscolher }: { opcoes: Opcao[]; desabilitado?: boolean; aoEscolher: (opcao: number) => void }) {
  return (
    <View style={estilos.linha}>
      {opcoes.map((o, i) => (
        <Pressable key={o.nome} accessibilityRole="button" disabled={desabilitado} aria-disabled={desabilitado} accessibilityLabel={tr('Escrever {0}', o.nome)} onPress={() => aoEscolher(i)}
          style={({ pressed }) => [estilos.opcao, desabilitado && { opacity: 0.5 }, pressed && { opacity: 0.7 }]}>
          <Text style={estilos.rotulo}>{o.nome}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  lugar: { flexGrow: 1, minHeight: 64, borderRadius: raio.campo, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao, alignItems: 'center', justifyContent: 'center', padding: 4 },
  daVez: { borderColor: cores.primaria },
  soando: { backgroundColor: cores.primariaClara },
  nome: { fontFamily: fontes.titulo, fontSize: 18, color: cores.texto },
  marca: { fontFamily: fontes.textoForte, fontSize: 14 },
  opcao: { flexGrow: 1, minWidth: 64, minHeight: 48, borderRadius: raio.pilula, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center', paddingHorizontal: espaco.p },
  rotulo: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.primariaTexto },
});
