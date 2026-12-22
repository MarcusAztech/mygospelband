import type { ProgressoAula, Trilha } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { ENTRADAS, INSTRUMENTOS_ENSINO } from '@/lib/ensino/instrumentos';
import { AulasIndicadasParaMim } from '@/lib/ensino/aulas-indicadas';
import { ConviteProfessor } from '@/lib/ensino/convite-professor';
import { TreinoDeHoje } from '@/lib/ensino/treino-de-hoje';
import { IconeInstrumento } from '@/lib/instrumentos';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';

/** Escola: as trilhas de cada instrumento, com o progresso de cada aula. */
export default function Escola() {
  const router = useRouter();
  const { token } = useSessao();
  const trilhas = useQuery({ queryKey: ['trilhas'], queryFn: api.trilhas });
  const progresso = useQuery({ queryKey: ['progresso'], queryFn: () => api.progresso(token!), enabled: !!token });
  const porAula = new Map((progresso.data?.aulas ?? []).map((p) => [p.aulaId, p]));
  const niveis = progresso.data?.niveis ?? [];

  return (
    <Tela titulo="Escola" subtitulo="Um pouco todo dia, com nota na hora">
      {!token && (
        <TicoDiz humor="sorrindo">Pode fazer as aulas sem entrar. Mas se entrar, eu lembro de onde você parou (e das notas, boas e ruins).</TicoDiz>
      )}
      {token && niveis.length > 0 && <TreinoDeHoje />}
      {token && progresso.isSuccess && niveis.length === 0 && (
        <Cartao destaque titulo="Comece pelo nivelamento">
          <Texto claro>Três perguntas rápidas para eu saber de onde você parte. Sem prova, sem vergonha.</Texto>
          <Botao variante="ambar" titulo="Fazer o nivelamento" onPress={() => router.push('/nivelamento')} />
        </Cartao>
      )}
      <AulasIndicadasParaMim />
      {token && (
        <Cartao titulo="Treino de ouvido">
          <Texto>Ouça os acordes das músicas da sua igreja e diga o que tocou. São oito perguntas, uns 5 minutos.</Texto>
          <Botao secundario titulo="Treinar o ouvido" onPress={() => router.push('/ouvido')} />
        </Cartao>
      )}
      {token && (
        <Cartao titulo="Ler ritmo">
          <Texto>Leia as figuras e toque no tempo, só com o dedo na tela. São seis exercícios, uns 4 minutos.</Texto>
          <Botao secundario titulo="Treinar o ritmo" onPress={() => router.push('/ritmo')} />
        </Cartao>
      )}
      {token && (
        <Cartao titulo="Ler notas">
          <Texto>Leia a pauta e toque no tecladinho, na clave de sol e na de fá. São seis exercícios, uns 3 minutos.</Texto>
          <Botao secundario titulo="Treinar a leitura" onPress={() => router.push('/notas')} />
        </Cartao>
      )}
      {token && (
        <Cartao titulo="Mudar de tom">
          <Texto>O culto pediu outro tom? Treine a troca de cabeça, com os acordes da sua igreja. São oito perguntas, uns 2 minutos.</Texto>
          <Botao secundario titulo="Treinar a mudança de tom" onPress={() => router.push('/mudar-tom')} />
        </Cartao>
      )}
      {token && (
        <Cartao titulo="Acordes em graus">
          <Texto>Entenda por que as músicas da sua igreja soam como soam, e mude de tom sem decorar tudo de novo.</Texto>
          <Botao secundario titulo="Explorar os graus" onPress={() => router.push('/graus')} />
        </Cartao>
      )}
      {token && (
        <Cartao titulo="Cantar em vozes">
          <Texto>Soprano, contralto, tenor ou baixo: aprenda uma linha com os acordes das músicas dos cultos.</Texto>
          <Botao secundario titulo="Aprender a minha voz" onPress={() => router.push('/vozes')} />
        </Cartao>
      )}
      <Cartao titulo="Afinador e metrônomo">
        <Texto>Afine o instrumento e acerte o andamento em qualquer hora, sem abrir aula.</Texto>
        <Botao secundario titulo="Abrir as ferramentas" onPress={() => router.push('/ferramentas')} />
      </Cartao>
      <ConviteProfessor />
      {trilhas.isPending && <ActivityIndicator />}
      {trilhas.isError && <Cartao titulo="Escola"><Texto>Não consegui carregar as trilhas. {trilhas.error.message}</Texto></Cartao>}
      {trilhas.data?.itens.map((t) => (
        <CartaoTrilha key={t.id} trilha={t} porAula={porAula}
          nivel={niveis.find((n) => n.instrumento === t.instrumento)?.nivel}
          abrir={(aulaId) => router.push(`/aula/${aulaId}`)} />
      ))}
      {token && niveis.length > 0 && (
        <Botao secundario titulo="Nivelar outro instrumento ou refazer" onPress={() => router.push('/nivelamento')} />
      )}
    </Tela>
  );
}

function CartaoTrilha({ trilha, porAula, nivel, abrir }: {
  trilha: Trilha; porAula: Map<string, ProgressoAula>; nivel?: number; abrir: (aulaId: string) => void;
}) {
  const aulas = trilha.modulos.flatMap((m) => m.aulas);
  const feitas = aulas.filter((a) => porAula.get(a.id)?.concluida).length;
  // Próxima = primeira não concluída a partir do módulo do nível.
  const inicio = trilha.modulos.slice((nivel ?? 1) - 1).flatMap((m) => m.aulas);
  const proxima = inicio.find((a) => !porAula.get(a.id)?.concluida) ?? aulas.find((a) => !porAula.get(a.id)?.concluida);

  // Com seis trilhas, só abre a lista de quem já começou ou se nivelou.
  const [mostrar, setMostrar] = useState<boolean | null>(null);
  const aberta = mostrar ?? (nivel !== undefined || aulas.some((a) => porAula.has(a.id)));

  return (
    <Cartao>
      <View style={estilos.topo}>
        <View style={estilos.icone}><IconeInstrumento funcao={INSTRUMENTOS_ENSINO[trilha.instrumento].funcao} cor={cores.primariaTexto} tamanho={26} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={estilos.titulo}>{trilha.titulo}</Text>
          <Text style={estilos.sub}>{`${feitas} de ${aulas.length} aulas${nivel ? ` · nível ${nivel}` : ''}`}</Text>
        </View>
        <Etiqueta tom={trilha.entrada === 'microfone' ? 'ambar' : 'marca'}>{ENTRADAS[trilha.entrada]}</Etiqueta>
      </View>
      <Texto suave>{trilha.descricao}</Texto>
      {proxima && <Botao titulo={`${feitas ? 'Continuar' : 'Começar'}: ${proxima.titulo}`} onPress={() => abrir(proxima.id)} />}
      <Pressable accessibilityRole="button" aria-expanded={aberta} onPress={() => setMostrar(!aberta)} style={estilos.abrir}>
        <Text style={estilos.textoAbrir}>{aberta ? 'Esconder as aulas' : `Ver as ${aulas.length} aulas`}</Text>
      </Pressable>
      {aberta && trilha.modulos.map((m) => (
        <View key={m.id} style={{ gap: 6 }}>
          <Text style={estilos.modulo}>{m.titulo}</Text>
          {m.aulas.map((a) => {
            const p = porAula.get(a.id);
            return (
              <Pressable key={a.id} accessibilityRole="button" onPress={() => abrir(a.id)}
                style={({ pressed }) => [estilos.aula, pressed && { backgroundColor: cores.primariaClara }]}>
                <View style={[estilos.bolinha, p?.concluida && estilos.feita, a.id === proxima?.id && estilos.atual]}>
                  <Text style={[estilos.marca, p?.concluida && { color: cores.sobreCerto }]}>{p?.concluida ? '✓' : a.id === proxima?.id ? '▶' : ''}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={estilos.nomeAula}>{a.titulo}</Text>
                  <Text style={estilos.sub}>{p ? `melhor nota ${p.melhorNota} · ${a.minutos} min` : `${a.minutos} min`}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: espaco.p + 2 },
  icone: { width: 48, height: 48, borderRadius: 16, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontFamily: fontes.titulo, fontSize: 18, color: cores.texto },
  sub: { fontFamily: fontes.textoMedio, fontSize: 13, color: cores.textoSuave },
  abrir: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  textoAbrir: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
  modulo: { fontFamily: fontes.titulo, fontSize: 15, color: cores.texto, marginTop: espaco.p },
  aula: { flexDirection: 'row', alignItems: 'center', gap: espaco.p + 2, padding: 8, borderRadius: 14 },
  bolinha: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: cores.campoBorda, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao },
  feita: { backgroundColor: cores.certo, borderColor: cores.certo },
  atual: { borderColor: cores.primaria },
  marca: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 13 },
  nomeAula: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
});
