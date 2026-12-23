import { podeMarcarCheguei, type ItemEscala } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { cores, espaco, fontes, raio } from '../tema';

export const horaCurta = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/**
 * "Cheguei" no Hoje: perto da hora do encontro (2 horas antes até 2 depois), quem está escalado avisa que chegou.
 * Marca em todas as funções da pessoa naquele encontro. A liderança vê a hora na chamada.
 */
export function BotaoCheguei({ data, minhas, igrejaId, token }: { data: string; minhas: ItemEscala[]; igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setAgora(new Date()), 60_000); return () => clearInterval(t); }, []);
  const vou = minhas.filter((e) => e.confirmacao !== 'recusado');
  const marcar = useMutation({
    mutationFn: async (chegou: boolean) => { for (const e of vou) await api.marcarCheguei(token, igrejaId, e.id, chegou); },
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
  });
  if (vou.length === 0 || !podeMarcarCheguei(data, agora)) return null;
  const chegou = vou.find((e) => e.chegouEm)?.chegouEm;
  if (chegou) {
    return (
      <View style={estilos.linha}>
        <Text style={estilos.feito}>{`👋 Você chegou às ${horaCurta(chegou)}`}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Desfazer o Cheguei" disabled={marcar.isPending} onPress={() => marcar.mutate(false)} style={estilos.desfazer}>
          <Text style={estilos.link}>Desfazer</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Avisar a liderança que cheguei" disabled={marcar.isPending}
      onPress={() => marcar.mutate(true)} style={estilos.botao}>
      <Text style={estilos.textoBotao}>{marcar.isPending ? 'Avisando…' : '👋 Cheguei'}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.m, flexWrap: 'wrap' },
  feito: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.certo },
  desfazer: { minHeight: 44, justifyContent: 'center' },
  link: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.primariaTexto },
  botao: { minHeight: 48, borderRadius: raio.pilula, justifyContent: 'center', alignItems: 'center', backgroundColor: cores.primariaFundo },
  textoBotao: { fontFamily: fontes.textoForte, fontSize: 17, color: cores.primariaTexto },
});
