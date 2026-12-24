import { tr } from '@/lib/idioma';
import type { Instrumento } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from './api';
import { faltaApresentar } from './apresentacao';
import { Botao, Campo } from './campos';
import { Cartao, Texto } from './componentes';
import { IconeInstrumento } from './instrumentos';
import { FUNCAO_DO_INSTRUMENTO, INSTRUMENTOS } from './ministerio/cores';
import { cores, espaco, fontes, raio } from './tema';

/** Quem acabou de entrar diz o nome e o que toca, para a liderança reconhecer a pessoa na hora da escala. */
export function Apresentacao({ igrejaId, token }: { igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token) });
  const [nome, setNome] = useState('');
  const [toco, setToco] = useState<Instrumento[]>([]);
  const salvar = useMutation({
    mutationFn: async () => {
      await api.mudarNome(token, nome.trim());
      if (toco.length > 0) await api.definirMeusInstrumentos(token, igrejaId, toco);
    },
    onSuccess: () => Promise.all([
      cliente.invalidateQueries({ queryKey: ['eu'] }),
      cliente.invalidateQueries({ queryKey: ['membros', igrejaId] }),
    ]),
  });
  const igreja = eu.data?.igrejas.find((i) => i.id === igrejaId);
  if (!eu.data || !igreja || salvar.isSuccess || !faltaApresentar(eu.data.usuario, igreja.instrumentos)) return null;
  return (
    <Cartao titulo={tr('Como a banda conhece você?')}>
      <Texto suave>{tr('Hoje você aparece como "{0}" na escala.', eu.data.usuario.nome)}</Texto>
      <Campo value={nome} onChangeText={setNome} placeholder={tr('Seu nome')} maxLength={80} autoComplete="name" autoCapitalize="words" accessibilityLabel={tr('Seu nome')} />
      <Texto forte>{tr('O que você toca?')}</Texto>
      <View style={estilos.grade}>
        {INSTRUMENTOS.map((t) => {
          const i = t as Instrumento;
          const ativo = toco.includes(i);
          return (
            <Pressable key={t} accessibilityRole="checkbox" aria-checked={ativo} accessibilityLabel={tr(FUNCAO_DO_INSTRUMENTO[t])}
              onPress={() => setToco((v) => (ativo ? v.filter((x) => x !== i) : [...v, i]))} style={[estilos.opcao, ativo && estilos.ativa]}>
              <IconeInstrumento funcao={FUNCAO_DO_INSTRUMENTO[t]} cor={ativo ? cores.sobrePrimaria : cores.primariaTexto} tamanho={20} />
              <Text style={[estilos.rotulo, ativo && { color: cores.sobrePrimaria }]}>{tr(FUNCAO_DO_INSTRUMENTO[t])}</Text>
            </Pressable>
          );
        })}
      </View>
      {salvar.isError && <Texto>{salvar.error.message}</Texto>}
      <Botao titulo={tr('Salvar')} onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={nome.trim().length < 2} />
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  opcao: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14,
    borderRadius: raio.pilula, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao,
  },
  ativa: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  rotulo: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.texto },
});
