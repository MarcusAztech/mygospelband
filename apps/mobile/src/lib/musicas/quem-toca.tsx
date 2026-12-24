import { tr } from '@/lib/idioma';
import { QUEM_TOCA, quemToca, type ParteMapa, type QuemToca } from '@mgb/contratos';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cores, espaco, fontes, raio } from '../tema';
import { FUNCAO_DO_INSTRUMENTO } from '../ministerio/cores';
import { Acao, Fila } from './campos-musica';

/** Marca quem toca na parte. Com todos marcados, nada é guardado: é o jeito normal. */
export function EditorQuemToca({ parte, aoMudar }: { parte: ParteMapa; aoMudar: (tocam: QuemToca[] | undefined) => void }) {
  const [aberto, setAberto] = useState(false);
  const agora = quemToca(parte.tocam) ?? tr('Tocam todos');
  if (!aberto) return <Fila><Acao titulo={agora} rotulo={tr('{0}: mudar quem toca em {1}', agora, parte.parte)} aoTocar={() => setAberto(true)} /></Fila>;
  const marcados: readonly QuemToca[] = parte.tocam ?? QUEM_TOCA;
  const alternar = (q: QuemToca) => {
    const novos = QUEM_TOCA.filter((x) => (x === q ? !marcados.includes(x) : marcados.includes(x)));
    // Uma parte sem ninguém não existe: o último marcado fica.
    if (novos.length > 0) aoMudar(novos.length === QUEM_TOCA.length ? undefined : novos);
  };
  return (
    <View style={estilos.fila}>
      {QUEM_TOCA.map((q) => {
        const ativo = marcados.includes(q);
        return (
          <Pressable key={q} accessibilityRole="checkbox" aria-checked={ativo} accessibilityLabel={tr('{0} em {1}', FUNCAO_DO_INSTRUMENTO[q], parte.parte)} onPress={() => alternar(q)} style={[estilos.pilula, ativo && estilos.ativa]}>
            <Text style={[estilos.texto, ativo && { color: cores.sobrePrimaria }]}>{tr(FUNCAO_DO_INSTRUMENTO[q])}</Text>
          </Pressable>
        );
      })}
      <Acao titulo={tr('Pronto')} rotulo={tr('Fechar quem toca em {0}', parte.parte)} aoTocar={() => setAberto(false)} />
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  pilula: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: raio.pilula, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  ativa: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  texto: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.texto },
});
