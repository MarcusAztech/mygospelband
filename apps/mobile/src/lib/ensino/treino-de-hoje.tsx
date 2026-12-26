import { tr } from '@/lib/idioma';
import type { AulaAberta, ItemDoDia, PassarRepertorio, TreinoDoDia } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Texto } from '@/lib/componentes';
import { RecheioDaBarra } from '@/lib/movimento/medida';
import { IconeInstrumento } from '@/lib/instrumentos';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { antesDoTreino, aquecimentoPrimeiro, fraseSequencia, letrasDaSemana, linhaDoRepertorio, resumoDoDia, rotaDoItem } from './dia';
import { INSTRUMENTOS_ENSINO } from './instrumentos';
import { instrumentoDeclarado } from './treino';
import { rapidoParaFirmar, rapidoParaSeguir } from './treinos-rapidos';

const ROTULO: Record<ItemDoDia['tipo'], string> = { aula: tr('Aula nova'), revisao: tr('Revisão'), reforco: tr('Reforço'), musica: tr('Música do culto') };

export function useTreinoDoDia() {
  const { token } = useSessao();
  return useQuery({ queryKey: ['treino-do-dia', token], queryFn: () => api.treinoDoDia(token!), enabled: !!token });
}

export function useTreinosRapidos() {
  const { token } = useSessao();
  return useQuery({ queryKey: ['treinos-rapidos', token], queryFn: () => api.treinosRapidos(token!), enabled: !!token });
}

/** O plano de hoje, com a meta, os dias seguidos e o que falta. `curto` é o da tela Hoje: só o próximo passo, porque a meta e os dias já estão no resumo. */
export function TreinoDeHoje({ curto }: { curto?: boolean }) {
  const router = useRouter();
  const { token } = useSessao();
  const treino = useTreinoDoDia();
  const t = treino.data;
  const rapido = rapidoParaSeguir(t, useTreinosRapidos().data);
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const declarado = instrumentoDeclarado(eu.data?.igrejas);

  if (!token || !t || t.precisaNivelar) {
    return (
      <Cartao destaque titulo={tr('Treino de hoje')}>
        <Texto claro>{treino.isError ? tr('Não consegui montar o seu treino agora. As aulas continuam na Escola.')
          : t?.precisaNivelar ? tr('Responda três perguntas e eu monto um treino de 10 minutos por dia {0}.', declarado ? tr('de {0}', INSTRUMENTOS_ENSINO[declarado].rotulo.toLowerCase()) : tr('para o seu instrumento'))
            : token ? tr('Montando o seu treino…') : tr('Uma aula curta com nota na hora: teclado, canto, violão, guitarra, baixo ou bateria.')}</Texto>
        {t?.precisaNivelar
          ? <Botao variante="ambar" titulo={declarado ? tr('Montar meu treino') : tr('Escolher meu instrumento')} onPress={() => router.push('/nivelamento')} />
          : (!token || treino.isError) && <Botao variante="ambar" titulo={tr('Ir para a Escola')} onPress={() => router.push('/escola')} />}
      </Cartao>
    );
  }

  const { percentual, bateuMeta, proximo } = resumoDoDia(t);
  const aquecer = aquecimentoPrimeiro(t);
  const antes = aquecer ? null : antesDoTreino(t);
  const visiveis = curto ? t.itens.filter((i) => !i.feito).slice(0, 1) : t.itens;
  return (
    <Cartao destaque titulo={tr('Treino de hoje')} acao={curto ? undefined : <Text style={estilos.minutos}>{tr('{0} de {1} min', t.minutosFeitos, t.metaMinutos)}</Text>}>
      {!curto && (
        <>
          <View style={estilos.barra} accessibilityLabel={tr('{0}% da meta de hoje', percentual)}><RecheioDaBarra percentual={percentual} style={estilos.cheio} /></View>
          <Texto claro>{fraseSequencia(t)}</Texto>
        </>
      )}
      <View>{visiveis.map((i) => <LinhaDoDia key={`${i.tipo}-${i.tipo === 'musica' ? i.musicaId : i.aulaId}`} item={i} abrir={() => router.push(rotaDoItem(i))} />)}</View>
      {t.passar && <LinhaDoRepertorio passar={t.passar} />}
      {bateuMeta ? <Texto claro forte>{tr('Meta de hoje batida. O que vier agora é lucro.')}</Texto>
        : !proximo && <Texto claro>{rapido ? tr('O plano de hoje acabou e faltam {0} min para a meta. Um treino rápido ajuda.', t.metaMinutos - t.minutosFeitos) : tr('Por hoje, o plano acabou. Repita uma aula ou escolha outra na Escola.')}</Texto>}
      {rapido && <Botao variante="ambar" titulo={tr('{0}, {1} min', rapido.nome, rapido.minutos)} onPress={() => router.push(rapido.rota)} />}
      {proximo && <Botao variante="ambar" titulo={t.minutosFeitos ? tr('Seguir o treino') : tr('Começar o treino')} onPress={() => router.push(aquecer ?? rotaDoItem(proximo))} />}
      {antes && (
        <Pressable accessibilityRole="link" onPress={() => router.push(antes.rota)} style={estilos.ver}>
          <Text style={estilos.textoVer}>{`${antes.titulo} ›`}</Text>
        </Pressable>
      )}
      {!curto && (
        <Pressable accessibilityRole="link" onPress={() => router.push('/minha-pratica')} style={estilos.ver}>
          <Text style={estilos.textoVer}>{tr('Minha meta e conquistas ›')}</Text>
        </Pressable>
      )}
    </Cartao>
  );
}

function LinhaDoDia({ item, abrir }: { item: ItemDoDia; abrir: () => void }) {
  const { funcao, rotulo } = INSTRUMENTOS_ENSINO[item.instrumento];
  return (
    <Pressable accessibilityRole="button" onPress={abrir} style={({ pressed }) => [estilos.linha, pressed && { opacity: 0.7 }]}
      accessibilityLabel={`${ROTULO[item.tipo]}: ${item.titulo}, ${rotulo}, ${item.feito ? tr('feito, nota {0}', item.nota) : tr('{0} minutos', item.minutos)}`}>
      <View style={[estilos.bolinha, item.feito && estilos.feita]}>
        {item.feito ? <Text style={estilos.marca}>✓</Text> : <IconeInstrumento funcao={funcao} cor={cores.sobrePrimaria} tamanho={18} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={estilos.tipo}>{`${ROTULO[item.tipo]} · ${item.feito ? tr('nota {0}', item.nota) : tr('{0} min', item.minutos)}`}</Text>
        <Text style={estilos.nome}>{item.titulo}</Text>
        {!item.feito && <Text style={estilos.tipo}>{item.motivo}</Text>}
      </View>
    </Pressable>
  );
}

/** Na véspera e no dia: tocar tudo em sequência, como no culto. */
function LinhaDoRepertorio({ passar }: { passar: PassarRepertorio }) {
  const router = useRouter();
  const { quando, falta, feito, rota } = linhaDoRepertorio(passar);
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(rota)} style={({ pressed }) => [estilos.linha, pressed && { opacity: 0.7 }]}
      accessibilityLabel={tr('Passar o repertório inteiro. {0}. {1}', quando, falta)}>
      <View style={[estilos.bolinha, feito && estilos.feita]}>
        {feito ? <Text style={estilos.marca}>✓</Text> : <IconeInstrumento funcao={INSTRUMENTOS_ENSINO[passar.instrumento].funcao} cor={cores.sobrePrimaria} tamanho={18} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={estilos.tipo}>{quando}</Text>
        <Text style={estilos.nome}>{tr('Passar o repertório inteiro')}</Text>
        <Text style={estilos.tipo}>{falta}</Text>
      </View>
    </Pressable>
  );
}

/** Os últimos sete dias: cheio quando praticou. */
export function Semana({ semana }: { semana: TreinoDoDia['semana'] }) {
  return (
    <View style={estilos.semana}>
      {letrasDaSemana(semana).map((d) => (
        <View key={d.dia} style={estilos.diaSemana} accessibilityLabel={tr('{0}: {1} minutos', d.nome, d.minutos)}>
          <View style={[estilos.circulo, d.minutos > 0 && estilos.praticou]}>
            <Text style={[estilos.minutosDia, d.minutos > 0 && { color: cores.sobrePrimaria }]}>{d.minutos || ''}</Text>
          </View>
          <Text style={estilos.letra}>{d.letra}</Text>
        </View>
      ))}
    </View>
  );
}

/** Depois de uma nota: o que vem a seguir no plano de hoje. `jaNaTela` é a aula que a tela já oferece em outro botão. */
export function SeguirTreino({ depoisDe, jaNaTela }: { depoisDe: string; jaNaTela?: string }) {
  const router = useRouter();
  const { data: t, isFetching } = useTreinoDoDia();
  const rapidos = useTreinosRapidos();
  if (!t || isFetching || t.precisaNivelar) return null;
  const { bateuMeta, proximo } = resumoDoDia(t);
  if (bateuMeta) return <Cartao titulo={tr('Meta de hoje batida')}><Texto>{fraseSequencia(t)}</Texto></Cartao>;
  const rapido = rapidos.isFetching ? null : rapidoParaSeguir(t, rapidos.data);
  if (rapido) {
    return (
      <Cartao titulo={tr('Faltam {0} min para a meta', t.metaMinutos - t.minutosFeitos)}>
        <Texto suave>{tr('O plano de hoje acabou. {0}: {1}', rapido.nome, rapido.explica)}</Texto>
        <Botao variante="ambar" titulo={tr('{0}, {1} min', rapido.nome, rapido.minutos)} onPress={() => router.replace(rapido.rota)} />
      </Cartao>
    );
  }
  const id = proximo && (proximo.tipo === 'musica' ? proximo.musicaId : proximo.aulaId);
  if (!proximo || id === depoisDe) return null;
  return (
    <Cartao titulo={tr('Faltam {0} min para a meta', t.metaMinutos - t.minutosFeitos)}>
      <Texto suave>{`${ROTULO[proximo.tipo]}: ${proximo.titulo}. ${proximo.motivo}`}</Texto>
      {id !== jaNaTela && <Botao variante="ambar" titulo={proximo.titulo} onPress={() => router.replace(rotaDoItem(proximo))} />}
    </Cartao>
  );
}

/** Depois de passar na aula: o treino rápido que firma o que ela ensinou. Voltar traz de novo para o resultado. */
export function FirmarAula({ treino }: { treino: AulaAberta['treino'] | undefined }) {
  const router = useRouter();
  const dia = useTreinoDoDia();
  const rapidos = useTreinosRapidos();
  if (dia.isFetching || rapidos.isFetching) return null;
  const firmar = rapidoParaFirmar(treino, rapidos.data, rapidoParaSeguir(dia.data, rapidos.data)?.tipo);
  if (!firmar) return null;
  return (
    <Cartao titulo={tr('Para firmar esta aula')}>
      <Texto suave>{firmar.motivo}</Texto>
      <Botao secundario titulo={tr('{0}, {1} min', firmar.nome, firmar.minutos)} onPress={() => router.push(firmar.rota)} />
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  minutos: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.sobrePrimaria },
  barra: { height: 12, borderRadius: raio.pilula, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  cheio: { height: 12, borderRadius: raio.pilula, backgroundColor: cores.ambar },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p + 2, paddingVertical: 6, minHeight: 48 },
  bolinha: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: cores.sobrePrimariaSuave, alignItems: 'center', justifyContent: 'center' },
  feita: { backgroundColor: cores.certo, borderColor: cores.certo },
  marca: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.sobreCerto },
  tipo: { fontFamily: fontes.textoMedio, fontSize: 13, color: cores.sobrePrimariaSuave },
  nome: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.sobrePrimaria },
  ver: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  textoVer: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.sobrePrimaria },
  semana: { flexDirection: 'row', justifyContent: 'space-between' },
  diaSemana: { alignItems: 'center', gap: 4 },
  circulo: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: cores.campoBorda, alignItems: 'center', justifyContent: 'center' },
  praticou: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  minutosDia: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.textoSuave },
  letra: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave },
});
