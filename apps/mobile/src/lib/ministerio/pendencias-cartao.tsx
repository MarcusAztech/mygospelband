import { tr } from '@/lib/idioma';
import type { Culto } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { dataBonita } from '../datas';
import { faltaNoRepertorio, proximoComMusicas } from '../musicas/falta-no-culto';
import { cores, espaco, fontes } from '../tema';
import type { pendenciasDaEscala } from './pendencias';

const DA_ESCALA = 4;
const DO_REPERTORIO = 3;

/** Para a liderança, na tela Hoje: tudo o que falta resolver, num cartão só. Sem nada, ele não aparece. */
export function Pendencias({ cultos, pendencias, igrejaId, token }: {
  cultos: Culto[]; pendencias: ReturnType<typeof pendenciasDaEscala>; igrejaId: string; token: string;
}) {
  const router = useRouter();
  const culto = proximoComMusicas(cultos, new Date());
  const letras = useQuery({ queryKey: ['letras-culto', igrejaId, culto?.id], queryFn: () => api.letrasDoCulto(token, igrejaId, culto!.id), enabled: !!culto });
  // Sem as letras não dá para afirmar que falta alguma.
  const falta = culto && letras.data ? faltaNoRepertorio(culto, letras.data.itens) : [];
  const total = pendencias.length + falta.length;
  if (total === 0) return null;
  return (
    <Cartao titulo={tr('Pendências')} acao={<Etiqueta tom="alerta">{String(total)}</Etiqueta>}>
      {pendencias.length > 0 && <Text style={estilos.parte} accessibilityRole="header">{tr('Na escala')}</Text>}
      {pendencias.slice(0, DA_ESCALA).map((p, k) => (
        <Linha key={`${p.cultoId}-${k}`} cor={p.peso === 0 ? cores.alerta : cores.ambar} acima={dataBonita(p.data)} texto={p.texto}
          abrir={() => router.push({ pathname: '/culto/[id]', params: { id: p.cultoId, igrejaId } })} />
      ))}
      {pendencias.length > DA_ESCALA && <Texto suave>{tr('E mais {0}. Veja no Ministério.', pendencias.length - DA_ESCALA)}</Texto>}
      {culto && falta.length > 0 && <Text style={estilos.parte} accessibilityRole="header">{tr('No repertório de {0}', dataBonita(culto.data))}</Text>}
      {culto && falta.slice(0, DO_REPERTORIO).map((f, n) => (
        <Linha key={`${f.musicaId}-${n}`} cor={cores.ambar} acima={f.titulo} texto={f.texto}
          abrir={() => router.push(f.onde === 'musica'
            ? { pathname: '/musica/[id]', params: { id: f.musicaId, igrejaId } }
            : { pathname: '/culto/[id]', params: { id: culto.id, igrejaId, aba: 'musicas' } })} />
      ))}
      {falta.length > DO_REPERTORIO && <Texto suave>{tr('E mais {0}.', falta.length - DO_REPERTORIO)}</Texto>}
    </Cartao>
  );
}

function Linha({ cor, acima, texto, abrir }: { cor: string; acima: string; texto: string; abrir: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${acima}. ${texto}`} onPress={abrir} style={estilos.linha}>
      <View style={[estilos.ponto, { backgroundColor: cor }]} />
      <View style={{ flex: 1 }}>
        <Text style={estilos.acima}>{acima}</Text>
        <Texto>{texto}</Texto>
      </View>
      <Text style={estilos.seta}>›</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  parte: { fontFamily: fontes.titulo, fontSize: 15, color: cores.texto },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4, minHeight: 44 },
  ponto: { width: 10, height: 10, borderRadius: 5 },
  acima: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave },
  seta: { fontFamily: fontes.titulo, fontSize: 20, color: cores.primariaTexto },
});
