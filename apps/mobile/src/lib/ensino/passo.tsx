import { NOTA_PARA_CONCLUIR, type Exercicio } from '@mgb/contratos';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Acao } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import {
  aparelhoInicial, avaliar, esperaOuvir, FRASE_CONFIANCA, MOTIVOS, naoMeOuviu, notaQueVale, podeContestar, somDoExercicio, type Avaliado,
} from './confianca';
import { partesDoExercicio } from './batidas';
import type { Passada } from './exercicio-musica';
import { ExercicioNaTela } from './exercicios';
import { TreinarPorPartes } from './por-partes';

/** Peças comuns da aula e do treino de uma música: um exercício por vez, com a barra de progresso. */

/** Exercício que ficou sem nota conta como zero. */
export const mediaDasNotas = (avaliados: (Avaliado | null)[], total: number) =>
  Math.round(avaliados.reduce<number>((s, a) => s + (notaQueVale(a) ?? 0), 0) / Math.max(1, total));

/** `etapa`: -1 antes de começar, 0 a total-1 no exercício e total no resultado. */
export function BarraProgresso({ etapa, total }: { etapa: number; total: number }) {
  const feito = Math.max(0, Math.min(etapa + 1, total + 1)) / (total + 1);
  return (
    <View style={estilos.barra} accessibilityLabel={`Progresso: ${Math.round(feito * 100)}%`}>
      <View style={[estilos.cheio, { width: `${feito * 100}%` }]} />
    </View>
  );
}

/** Tempo ouvindo sem reconhecer nada até oferecer a saída. */
const ESPERA_SEM_OUVIR_MS = 20_000;

/** Quem usa passa `key` diferente por exercício, para começar cada um do zero. */
export function CartaoExercicio({ ex, etapa, total, avaliado, aoAvaliar, aoAparelho, aoPassar, aoAvancar, titulo, seguinte, nome, porPartes }: {
  ex: Exercicio; etapa: number; total: number; avaliado: Avaliado | null;
  aoAvaliar: (a: Avaliado) => void; aoAparelho?: (aparelho: string) => void; aoPassar?: (p: Passada) => void; aoAvancar: () => void;
  /** No lugar de "Exercício 1" e de "Próximo exercício". */
  titulo?: string; seguinte?: string;
  /** Como escrever as notas. Precisa ser sempre a mesma função. */
  nome?: (nota: number) => string;
  /** Oferece montar a levada por partes quando a nota sai baixa. */
  porPartes?: boolean;
}) {
  const aparelho = useRef(aparelhoInicial(ex.tipo));
  const [preso, setPreso] = useState(false);
  const [montando, setMontando] = useState(false);
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => { somDoExercicio.zerar(); return () => clearTimeout(espera.current); }, []);

  const mudouAparelho = useCallback((a: string) => {
    aparelho.current = a;
    aoAparelho?.(a);
    clearTimeout(espera.current);
    if (esperaOuvir(ex.tipo, a)) espera.current = setTimeout(() => setPreso(true), ESPERA_SEM_OUVIR_MS);
  }, [aoAparelho, ex.tipo]);
  const terminou = useCallback((nota: number) => {
    aoAvaliar(avaliar(ex.tipo, nota, aparelho.current, somDoExercicio));
    somDoExercicio.zerar(); // a próxima tentativa mede o próprio som
  }, [aoAvaliar, ex.tipo]);

  const cabecalho = titulo ?? `Exercício ${etapa + 1}`;
  const partes = porPartes && (notaQueVale(avaliado) ?? NOTA_PARA_CONCLUIR) < NOTA_PARA_CONCLUIR ? partesDoExercicio(ex) : [];
  if (montando && partes.length) return <Cartao titulo={cabecalho}><TreinarPorPartes partes={partes} aoVoltar={() => setMontando(false)} /></Cartao>;

  return (
    <Cartao titulo={cabecalho}>
      <Texto forte>{ex.instrucao}</Texto>
      <ExercicioNaTela ex={ex} aoTerminar={terminou} aoAparelho={mudouAparelho} aoPassar={aoPassar} nome={nome} />
      {!avaliado && preso && (
        <Botao secundario titulo="Toquei certo e o app não me ouve" onPress={() => aoAvaliar(naoMeOuviu(ex.tipo))} />
      )}
      {avaliado && (
        <>
          <Text style={estilos.nota}>{`Nota: ${notaQueVale(avaliado)}`}</Text>
          <Contestar avaliado={avaliado} aoMudar={aoAvaliar} />
          {partes.length > 0 && <Botao secundario titulo="Treinar por partes" onPress={() => setMontando(true)} />}
          <Botao titulo={etapa + 1 < total ? seguinte ?? 'Próximo exercício' : 'Ver resultado'} onPress={aoAvancar} />
        </>
      )}
    </Cartao>
  );
}

/** O quanto o app confia na nota e o botão para quem tocou certo e o app errou. */
function Contestar({ avaliado: a, aoMudar }: { avaliado: Avaliado; aoMudar: (a: Avaliado) => void }) {
  const [aberto, setAberto] = useState(false);
  if (!a.entrada) return null;
  if (a.contestada) {
    return (
      <View style={estilos.contestar}>
        <Text style={estilos.confianca}>
          {`Anotado. ${a.nota < NOTA_PARA_CONCLUIR ? `O exercício vale ${NOTA_PARA_CONCLUIR}, o mínimo para passar.` : 'Sua nota continua a mesma.'} Isso me ajuda a ouvir melhor.`}
        </Text>
        {a.nota > 0 && <Acao titulo="Desfazer" aoTocar={() => { setAberto(false); aoMudar({ ...a, contestada: null }); }} />}
      </View>
    );
  }
  return (
    <View style={estilos.contestar}>
      <Text style={estilos.confianca}>{FRASE_CONFIANCA[a.confianca]}</Text>
      {podeContestar(a) && !aberto && <Acao titulo="Toquei certo" aoTocar={() => setAberto(true)} />}
      {podeContestar(a) && aberto && (
        <>
          <Texto forte>O que o app errou?</Texto>
          <Pilulas opcoes={MOTIVOS} valor={null} aoEscolher={(contestada) => aoMudar({ ...a, contestada })} />
        </>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: { height: 12, borderRadius: 999, backgroundColor: cores.primariaClara, overflow: 'hidden' },
  cheio: { height: '100%', backgroundColor: cores.primaria, borderRadius: 999 },
  nota: { fontFamily: fontes.titulo, fontSize: 18, color: cores.texto, textAlign: 'center', marginTop: espaco.p },
  contestar: { gap: espaco.p, alignItems: 'center' },
  confianca: { fontFamily: fontes.textoMedio, fontSize: 14, color: cores.textoSuave, textAlign: 'center' },
});
