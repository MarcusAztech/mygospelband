import { tr } from '@/lib/idioma';
import type { InstrumentoEnsino, ProgressoAula, Trilha } from '@mgb/contratos';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao, Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { cores, espaco, fontes } from '../tema';
import { acharNaEscola } from './achar-aula';

const NA_TELA = 8;

/** Achar uma aula, um treino rápido ou uma ferramenta pelo nome, em todas as trilhas. */
export function BuscaNaEscola({ trilhas, porAula, meus, comLogin }: { trilhas: Trilha[]; porAula: Map<string, ProgressoAula>; meus: InstrumentoEnsino[]; /** Treinos rápidos e parte das ferramentas pedem login. */ comLogin: boolean }) {
  const router = useRouter();
  const [busca, setBusca] = useState('');
  const [todas, setTodas] = useState(false);
  const achados = acharNaEscola(trilhas, busca, meus).filter((a) => comLogin || !a.pedeLogin);
  const procurou = busca.trim().length > 1;
  return (
    <Cartao titulo={tr('O que você procura?')}>
      <Campo value={busca} onChangeText={(t) => { setBusca(t); setTodas(false); }} placeholder={tr('Ex.: pestana, virada, afinador')} accessibilityLabel={tr('Achar uma aula, um treino ou uma ferramenta')} autoCorrect={false} />
      {procurou && (
        <View accessibilityLiveRegion="polite">
          <Texto suave>{achados.length === 0 ? tr('Não achei na Escola. O dicionário pode explicar essa palavra.') : achados.length === 1 ? tr('1 resultado') : tr('{0} resultados', achados.length)}</Texto>
        </View>
      )}
      {(todas ? achados : achados.slice(0, NA_TELA)).map((a) => {
        const p = a.aulaId ? porAula.get(a.aulaId) : undefined;
        return (
          <Pressable key={a.chave} accessibilityRole="link" onPress={() => router.push(a.rota)} style={({ pressed }) => [estilos.linha, pressed && { backgroundColor: cores.primariaClara }]}>
            <View style={{ flex: 1 }}>
              <Text style={estilos.nome}>{a.nome}</Text>
              <Texto suave>{p ? tr('{0} · melhor nota {1}', a.onde, p.melhorNota) : a.onde}</Texto>
            </View>
            <Text style={estilos.seta}>›</Text>
          </Pressable>
        );
      })}
      {!todas && achados.length > NA_TELA && <Botao secundario titulo={tr('Ver mais {0}', achados.length - NA_TELA)} onPress={() => setTodas(true)} />}
      {procurou && achados.length === 0 && <Botao secundario titulo={tr('Abrir o dicionário')} onPress={() => router.push('/dicionario')} />}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, minHeight: 48, padding: espaco.p, borderRadius: 14 },
  nome: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  seta: { fontFamily: fontes.tituloForte, fontSize: 22, color: cores.primariaTexto },
});
