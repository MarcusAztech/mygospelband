import type { Ministerio } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Texto } from '@/lib/componentes';
import { espaco } from '@/lib/tema';

/** Liderança: passa a pessoa deste ministério para outro (os instrumentos vão junto). */
export function MoverPessoa({ igrejaId, token, de, membroId, nome, outros, fechar }: {
  igrejaId: string; token: string; de: string; membroId: string; nome: string; outros: Pick<Ministerio, 'id' | 'nome'>[]; fechar: () => void;
}) {
  const cliente = useQueryClient();
  const [para, setPara] = useState<Pick<Ministerio, 'id' | 'nome'> | null>(null);
  const mover = useMutation({
    mutationFn: () => api.moverDeMinisterio(token, igrejaId, de, membroId, para!.id),
    onSuccess: () => { void cliente.invalidateQueries({ queryKey: ['ministerios', igrejaId] }); },
  });
  const primeiro = nome.split(' ')[0];
  if (mover.isSuccess) {
    const n = mover.data.escalasNaOrigem;
    return (
      <View style={estilos.caixa} accessibilityLiveRegion="polite">
        <Texto>{`${primeiro} agora está no ${mover.data.ministerio.nome}.`}{n > 0 ? ` Continua na escala de ${n} encontro${n > 1 ? 's' : ''} daqui; tire na escala se precisar.` : ''}</Texto>
        <Botao secundario titulo="Fechar" onPress={fechar} />
      </View>
    );
  }
  if (outros.length === 0) return <View style={estilos.caixa}><Texto suave>A igreja ainda não tem outro ministério.</Texto></View>;
  return (
    <View style={estilos.caixa}>
      <Texto>{para ? `Passar ${primeiro} para o ${para.nome}? Os instrumentos vão junto.` : `Passar ${primeiro} para qual ministério?`}</Texto>
      {!para && (
        <View style={estilos.fila}>
          {outros.map((o) => <Botao key={o.id} secundario titulo={o.nome} onPress={() => setPara(o)} />)}
        </View>
      )}
      {mover.isError && <Texto>{mover.error.message}</Texto>}
      <View style={estilos.fila}>
        {para && <Botao titulo="Passar" onPress={() => mover.mutate()} carregando={mover.isPending} />}
        <Botao secundario titulo={para ? 'Voltar' : 'Cancelar'} onPress={() => (para ? setPara(null) : fechar())} />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { gap: espaco.p, paddingVertical: espaco.p },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
});
