import type { ProgressoAula, Trilha } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { ENTRADAS, INSTRUMENTOS_ENSINO } from '@/lib/ensino/instrumentos';
import { aulasQueFaltam } from '@/lib/ensino/adiantar-estudo';
import { AulasIndicadasParaMim } from '@/lib/ensino/aulas-indicadas';
import { BuscaNaEscola } from '@/lib/ensino/busca-na-escola';
import { ImprimirTrilha } from '@/lib/ensino/imprimir-trilha';
import { CartaoRevisao } from '@/lib/ensino/cartao-revisao';
import { CartaoTreinosRapidos } from '@/lib/ensino/cartao-treinos-rapidos';
import { ConviteProfessor } from '@/lib/ensino/convite-professor';
import { faltaNoModulo } from '@/lib/ensino/modulo-inteiro';
import { TreinoDeHoje } from '@/lib/ensino/treino-de-hoje';
import { IconeInstrumento } from '@/lib/instrumentos';
import { Acao, Fila } from '@/lib/musicas/campos-musica';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { NotasEsperando } from '@/lib/ensino/guardar-nota';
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
      {token && <NotasEsperando />}
      {token && niveis.length > 0 && <TreinoDeHoje />}
      {token && progresso.isSuccess && niveis.length === 0 && (
        <Cartao destaque titulo="Comece pelo nivelamento">
          <Texto claro>Três perguntas rápidas para eu saber de onde você parte. Sem prova, sem vergonha.</Texto>
          <Botao variante="ambar" titulo="Fazer o nivelamento" onPress={() => router.push('/nivelamento')} />
        </Cartao>
      )}
      <AulasIndicadasParaMim />
      <CartaoRevisao />
      {trilhas.data && <BuscaNaEscola trilhas={trilhas.data.itens} porAula={porAula} meus={niveis.map((n) => n.instrumento)} comLogin={!!token} />}
      <CartaoTreinosRapidos />
      <Cartao titulo="Ferramentas">
        <Texto>Afine, acerte o andamento, deixe um fundo tocando e veja como se faz um acorde a qualquer hora, sem abrir aula.</Texto>
        <Botao secundario titulo="Afinador, metrônomo e fundo" onPress={() => router.push('/ferramentas')} />
        <Botao secundario titulo="Acordes" onPress={() => router.push('/acordes')} />
        <Botao secundario titulo="Exercícios de dedo, nas cordas e no teclado" onPress={() => router.push('/dedos')} />
        <Botao secundario titulo="Exercícios de mão, na bateria" onPress={() => router.push('/maos')} />
        <Botao secundario titulo="Linha de baixo para os seus acordes" onPress={() => router.push('/linha-de-baixo')} />
        <Botao secundario titulo="Viradas da bateria" onPress={() => router.push('/viradas')} />
        <Botao secundario titulo="Respirar para cantar" onPress={() => router.push('/respirar')} />
        <Botao secundario titulo="Ver a minha voz" onPress={() => router.push('/ver-voz')} />
      </Cartao>
      <Cartao titulo="Dicionário do músico">
        <Texto>Pestana, inversão, contratempo: o que cada palavra quer dizer, com exemplo para ouvir.</Texto>
        <Botao secundario titulo="Abrir o dicionário" onPress={() => router.push('/dicionario')} />
      </Cartao>
      <ConviteProfessor />
      {trilhas.isPending && <ActivityIndicator />}
      {trilhas.isError && <Cartao titulo="Escola"><Texto>Não consegui carregar as trilhas. {trilhas.error.message}</Texto></Cartao>}
      {trilhas.data?.itens.map((t) => (
        <CartaoTrilha key={t.id} trilha={t} porAula={porAula}
          nivel={niveis.find((n) => n.instrumento === t.instrumento)?.nivel}
          abrir={(aulaId) => router.push(`/aula/${aulaId}`)} abrirModulo={(id) => router.push(`/modulo/${id}`)} />
      ))}
      {token && niveis.length > 0 && (
        <Botao secundario titulo="Nivelar outro instrumento ou refazer" onPress={() => router.push('/nivelamento')} />
      )}
    </Tela>
  );
}

function CartaoTrilha({ trilha, porAula, nivel, abrir, abrirModulo }: {
  trilha: Trilha; porAula: Map<string, ProgressoAula>; nivel?: number; abrir: (aulaId: string) => void; abrirModulo: (id: string) => void;
}) {
  const aulas = trilha.modulos.flatMap((m) => m.aulas);
  const feitas = aulas.filter((a) => porAula.get(a.id)?.concluida).length;
  const proxima = aulasQueFaltam(trilha, new Set(aulas.filter((a) => porAula.get(a.id)?.concluida).map((a) => a.id)), nivel)[0];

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
          {faltaNoModulo(m, [...porAula.values()]).length === 0 && <Fila><Acao titulo="Fechar o módulo" rotulo={`Fechar o módulo ${m.titulo}`} aoTocar={() => abrirModulo(m.id)} /></Fila>}
        </View>
      ))}
      {aberta && <ImprimirTrilha trilha={trilha} />}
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
