import { tr } from '@/lib/idioma';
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
import { modulosAVista, trilhasNaEscola } from '@/lib/ensino/trilhas-na-escola';
import { CartaoFerramentas } from '@/lib/ensino/cartao-ferramentas';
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
  // Espera saber o que a pessoa estuda, para as trilhas não trocarem de lugar na frente dela.
  const carregando = !!token && progresso.isPending;
  const { noComeco, noFim } = trilhasNaEscola(trilhas.data?.itens ?? [], niveis.map((n) => n.instrumento));
  const cartao = (t: Trilha) => (
    <CartaoTrilha key={t.id} trilha={t} porAula={porAula}
      nivel={niveis.find((n) => n.instrumento === t.instrumento)?.nivel}
      abrir={(aulaId) => router.push(`/aula/${aulaId}`)} abrirModulo={(id) => router.push(`/modulo/${id}`)} />
  );

  return (
    <Tela titulo={tr('Escola')} subtitulo={tr('Um pouco todo dia, com nota na hora')}>
      {!token && (
        <TicoDiz humor="sorrindo">{tr('Pode fazer as aulas sem entrar. Mas se entrar, eu lembro de onde você parou (e das notas, boas e ruins).')}</TicoDiz>
      )}
      {token && <NotasEsperando />}
      {token && niveis.length > 0 && <TreinoDeHoje />}
      {token && progresso.isSuccess && niveis.length === 0 && (
        <Cartao destaque titulo={tr('Comece pelo nivelamento')}>
          <Texto claro>{tr('Três perguntas rápidas para eu saber de onde você parte. Sem prova, sem vergonha.')}</Texto>
          <Botao variante="ambar" titulo={tr('Fazer o nivelamento')} onPress={() => router.push('/nivelamento')} />
        </Cartao>
      )}
      <AulasIndicadasParaMim />
      <CartaoRevisao />
      {trilhas.data && <BuscaNaEscola trilhas={trilhas.data.itens} porAula={porAula} meus={niveis.map((n) => n.instrumento)} comLogin={!!token} />}
      {trilhas.isPending && <ActivityIndicator />}
      {trilhas.isError && <Cartao titulo={tr('Escola')}><Texto>{tr('Não consegui carregar as trilhas. {0}', trilhas.error.message)}</Texto></Cartao>}
      {!carregando && noComeco.map(cartao)}
      <CartaoTreinosRapidos />
      {!carregando && <CartaoFerramentas meus={niveis.map((n) => n.instrumento)} />}
      <Cartao titulo={tr('Dicionário do músico')}>
        <Texto>{tr('Pestana, inversão, contratempo: o que cada palavra quer dizer, com exemplo para ouvir.')}</Texto>
        <Botao secundario titulo={tr('Abrir o dicionário')} onPress={() => router.push('/dicionario')} />
      </Cartao>
      <ConviteProfessor />
      {noFim.map(cartao)}
      {token && niveis.length > 0 && (
        <Botao secundario titulo={tr('Nivelar outro instrumento ou refazer')} onPress={() => router.push('/nivelamento')} />
      )}
    </Tela>
  );
}

function CartaoTrilha({ trilha, porAula, nivel, abrir, abrirModulo }: {
  trilha: Trilha; porAula: Map<string, ProgressoAula>; nivel?: number; abrir: (aulaId: string) => void; abrirModulo: (id: string) => void;
}) {
  const aulas = trilha.modulos.flatMap((m) => m.aulas);
  const feitas = new Set(aulas.filter((a) => porAula.get(a.id)?.concluida).map((a) => a.id));
  const proxima = aulasQueFaltam(trilha, feitas, nivel)[0];

  // Fechada, quem já começou ou se nivelou vê só o módulo em que está: a lista inteira empurrava os treinos para longe.
  const [aberta, setAberta] = useState(false);
  const comecou = nivel !== undefined || aulas.some((a) => porAula.has(a.id));
  const modulos = aberta ? trilha.modulos : comecou ? modulosAVista(trilha.modulos, proxima?.id, feitas) : [];

  return (
    <Cartao>
      <View style={estilos.topo}>
        <View style={estilos.icone}><IconeInstrumento funcao={INSTRUMENTOS_ENSINO[trilha.instrumento].funcao} cor={cores.primariaTexto} tamanho={26} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={estilos.titulo}>{trilha.titulo}</Text>
          <Text style={estilos.sub}>{tr('{0} de {1} aulas{2}', feitas.size, aulas.length, nivel ? tr(' · nível {0}', nivel) : '')}</Text>
        </View>
        <Etiqueta tom={trilha.entrada === 'microfone' ? 'ambar' : 'marca'}>{ENTRADAS[trilha.entrada]}</Etiqueta>
      </View>
      <Texto suave>{trilha.descricao}</Texto>
      {proxima && <Botao titulo={`${feitas.size ? tr('Continuar') : tr('Começar')}: ${proxima.titulo}`} onPress={() => abrir(proxima.id)} />}
      {modulos.map((m) => (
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
                  <Text style={estilos.sub}>{p ? tr('melhor nota {0} · {1} min', p.melhorNota, a.minutos) : tr('{0} min', a.minutos)}</Text>
                </View>
              </Pressable>
            );
          })}
          {faltaNoModulo(m, [...porAula.values()]).length === 0 && <Fila><Acao titulo={tr('Fechar o módulo')} rotulo={tr('Fechar o módulo {0}', m.titulo)} aoTocar={() => abrirModulo(m.id)} /></Fila>}
        </View>
      ))}
      <Pressable accessibilityRole="button" aria-expanded={aberta} onPress={() => setAberta(!aberta)} style={estilos.abrir}>
        <Text style={estilos.textoAbrir}>{aberta ? comecou ? tr('Ver só o módulo de agora') : tr('Esconder as aulas') : tr('Ver as {0} aulas', aulas.length)}</Text>
      </Pressable>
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
