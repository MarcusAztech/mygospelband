import type { Culto } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Texto } from '../componentes';
import { cores, espaco, fontes, raio } from '../tema';
import { fraseDaEquipe } from './equipes-dados';

/** Na escala do culto (liderança): escalar uma equipe salva, ou salvar a escala atual como equipe. */
export function EquipesNoCulto({ culto, igrejaId, token, aoMudar }: { culto: Culto; igrejaId: string; token: string; aoMudar: () => unknown }) {
  const cliente = useQueryClient();
  const equipes = useQuery({ queryKey: ['equipes', igrejaId], queryFn: () => api.equipes(token, igrejaId) });
  const lista = (equipes.data?.itens ?? []).filter((e) => !e.ministerioId || !culto.ministerioId || e.ministerioId === culto.ministerioId);
  const [resultado, setResultado] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [nome, setNome] = useState('');
  const escalar = useMutation({
    mutationFn: (equipeId: string) => api.escalarEquipe(token, igrejaId, culto.id, equipeId),
    onSuccess: (r) => { setResultado(fraseDaEquipe(r)); return aoMudar(); },
  });
  const doCulto = culto.escala.flatMap((e) => (e.membroId ? [{ membroId: e.membroId, funcao: e.funcao }] : []));
  const salvar = useMutation({
    mutationFn: () => api.criarEquipe(token, igrejaId, { nome: nome.trim(), ministerioId: culto.ministerioId, itens: doCulto }),
    onSuccess: (e) => {
      setSalvando(false); setNome(''); setResultado(`Equipe “${e.nome}” salva com ${e.itens.length} ${e.itens.length === 1 ? 'função' : 'funções'}.`);
      return cliente.invalidateQueries({ queryKey: ['equipes', igrejaId] });
    },
  });

  return (
    <View style={{ gap: espaco.p }}>
      {lista.length > 0 && (
        <>
          <Text style={estilos.rotulo}>Escalar uma equipe</Text>
          <View style={estilos.chips}>
            {lista.map((e) => (
              <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={`Escalar a ${e.nome}: ${e.itens.map((i) => `${i.nome} (${i.funcao})`).join(', ')}`}
                onPress={() => escalar.mutate(e.id)} disabled={escalar.isPending} style={estilos.chip}>
                <Text style={estilos.textoChip}>{(() => { const n = new Set(e.itens.map((i) => i.membroId)).size; return `${e.nome} (${n} ${n === 1 ? 'pessoa' : 'pessoas'})`; })()}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
      {resultado && <Texto>{resultado}</Texto>}
      {(escalar.isError || salvar.isError) && <Texto>{(escalar.error ?? salvar.error)!.message}</Texto>}
      {doCulto.length > 0 && (salvando ? (
        <View style={{ gap: espaco.p }}>
          <Campo value={nome} onChangeText={setNome} placeholder="Nome da equipe (ex.: Equipe A)" maxLength={60} />
          <Botao titulo="Salvar equipe" onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={nome.trim().length < 2} />
          <Botao secundario titulo="Cancelar" onPress={() => setSalvando(false)} />
        </View>
      ) : (
        <Botao secundario titulo="Salvar esta escala como equipe" onPress={() => setSalvando(true)} />
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  rotulo: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave, textTransform: 'uppercase', letterSpacing: 0.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: raio.pilula, backgroundColor: cores.primariaClara },
  textoChip: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 14 },
});
