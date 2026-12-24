import { tr } from '@/lib/idioma';
import { useState } from 'react';
import { View } from 'react-native';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { espaco } from '../tema';
import type { ParteParaTreinar } from './batidas';
import { ExercicioNaTela } from './exercicios';

/** Nota de uma parte que já deixa passar para a próxima. */
const PARTE_FIRME = 80;
const nada = () => undefined;

/** O que fazer depois de treinar uma parte da levada ou um andamento mais lento. A nota não é guardada. */
export function NotaDaParte({ nota, seguinte, aoSeguir, aviso }: { nota: number; seguinte: string; aoSeguir: () => void; aviso: string }) {
  const firme = nota >= PARTE_FIRME;
  return (
    <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
      <Texto forte>{tr('Nota {0}. {1}', nota, firme ? tr('Está firme.') : tr('Repita antes de seguir.'))}</Texto>
      {firme && <Botao titulo={tr('Seguir: {0}', seguinte)} onPress={aoSeguir} />}
      <Texto suave>{aviso}</Texto>
    </View>
  );
}

const POR_ONDE = {
  partes: { inteiro: tr('a levada inteira'), aviso: tr('A nota de uma parte não conta. Vale a da levada inteira.') },
  erro: { inteiro: tr('o exercício inteiro'), aviso: tr('A nota daqui não conta. Vale a do exercício inteiro.') },
  devagar: { inteiro: tr('o andamento do exercício'), aviso: tr('A nota daqui não conta. Vale a do andamento do exercício.') },
};
export type PorOnde = keyof typeof POR_ONDE;

/** Dentro de uma aula ou do treino de uma música: monta a levada parte por parte, sobe o andamento ou repete o que errou, e volta ao exercício. */
export function TreinarAntes({ por, partes, aoVoltar, nome }: { por: PorOnde; partes: ParteParaTreinar[]; aoVoltar: () => void; nome?: (nota: number) => string }) {
  const [parte, setParte] = useState(0);
  const [nota, setNota] = useState<number | null>(null);
  const irPara = (n: number) => { setNota(null); if (n < partes.length) setParte(n); else aoVoltar(); };
  const { ex } = partes[parte]!;
  const { inteiro, aviso } = POR_ONDE[por];
  return (
    <>
      {partes.length > 1 && <Pilulas opcoes={partes.map((p, i) => ({ valor: String(i), rotulo: p.rotulo }))} valor={String(parte)} aoEscolher={(i) => irPara(Number(i))} />}
      <Texto>{ex.instrucao}</Texto>
      <ExercicioNaTela key={parte} ex={ex} aoTerminar={setNota} aoAparelho={nada} nome={nome} />
      {nota !== null && <NotaDaParte nota={nota} seguinte={partes[parte + 1]?.rotulo ?? inteiro} aoSeguir={() => irPara(parte + 1)} aviso={aviso} />}
      <Botao secundario titulo={tr('Voltar para {0}', inteiro)} onPress={aoVoltar} />
    </>
  );
}
