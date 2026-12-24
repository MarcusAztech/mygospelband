import { tr } from '@/lib/idioma';
import type { Culto } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { dataBonita } from '../datas';
import { cores, espaco, fontes } from '../tema';
import { faltaNoRepertorio, proximoComMusicas } from './falta-no-culto';

const MOSTRAR = 6;

/** Para a liderança, na tela Hoje: o que completar nas músicas do próximo culto. Tudo pronto, o cartão não aparece. */
export function FaltaNoRepertorio({ cultos, igrejaId, token }: { cultos: Culto[]; igrejaId: string; token: string }) {
  const router = useRouter();
  const culto = proximoComMusicas(cultos, new Date());
  const letras = useQuery({ queryKey: ['letras-culto', igrejaId, culto?.id], queryFn: () => api.letrasDoCulto(token, igrejaId, culto!.id), enabled: !!culto });
  // Sem as letras não dá para afirmar que falta alguma.
  if (!culto || !letras.data) return null;
  const falta = faltaNoRepertorio(culto, letras.data.itens);
  if (falta.length === 0) return null;
  return (
    <Cartao titulo={tr('Para completar no repertório')} acao={<Etiqueta tom="ambar">{String(falta.length)}</Etiqueta>}>
      <Texto suave>{dataBonita(culto.data)}</Texto>
      {falta.slice(0, MOSTRAR).map((f, n) => (
        <Pressable key={`${f.musicaId}-${n}`} accessibilityRole="link" accessibilityLabel={`${f.titulo}. ${f.texto}`} style={estilos.linha}
          onPress={() => router.push(f.onde === 'musica'
            ? { pathname: '/musica/[id]', params: { id: f.musicaId, igrejaId } }
            : { pathname: '/culto/[id]', params: { id: culto.id, igrejaId, aba: 'musicas' } })}>
          <View style={{ flex: 1 }}>
            <Texto forte>{f.titulo}</Texto>
            <Texto suave>{f.texto}</Texto>
          </View>
          <Text style={estilos.seta}>›</Text>
        </Pressable>
      ))}
      {falta.length > MOSTRAR && <Texto suave>{tr('E mais {0}.', falta.length - MOSTRAR)}</Texto>}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4 },
  seta: { fontFamily: fontes.titulo, fontSize: 20, color: cores.primariaTexto },
});
