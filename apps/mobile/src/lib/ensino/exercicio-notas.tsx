import { tr } from '@/lib/idioma';
import { type ExercicioLeitura, midiEscrito, nomeEscrito } from '@mgb/contratos';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { espaco } from '../tema';
import { TicoDiz } from '../tico';
import { COMECO, DICA_CLAVE, lerTecla, NOME_CLAVE, notaDaLeitura, ondeFica, teclasDaLeitura } from './ler-notas';
import { useMidi } from './midi';
import { PautaDeNotas, type SituacaoDaNota } from './partitura-notas';
import { tocarNota } from './som';
import { Tecladinho } from './tecladinho';
import { VerOQueLeu } from './ver-o-que-leu';

type De<T extends ExercicioLeitura['tipo']> = Extract<ExercicioLeitura, { tipo: T }>;
interface Props<T extends ExercicioLeitura['tipo']> { ex: De<T>; titulo: string; ultimo: boolean; aoTerminar: (nota: number) => void }
const proximo = (ultimo: boolean) => (ultimo ? tr('Ver resultado') : tr('Próximo'));

/** Ver a nota e dizer o nome. Uma tentativa só; o som vem depois, para não entregar. */
export function DarONome({ ex, titulo, ultimo, aoTerminar }: Props<'nomear'>) {
  const [resposta, setResposta] = useState<string | null>(null);
  const certa = nomeEscrito(ex.nota);
  const so = useMemo(() => [ex.nota], [ex.nota]);
  return (
    <Cartao titulo={titulo}>
      <Texto forte>{tr('Que nota é esta?')}</Texto>
      <Texto suave>{NOME_CLAVE[ex.clave]}</Texto>
      <PautaDeNotas clave={ex.clave} notas={[ex.nota]} />
      {resposta === null
        ? <Pilulas opcoes={ex.opcoes.map((o) => ({ valor: o, rotulo: o }))} valor={null} aoEscolher={(o) => { setResposta(o); tocarNota(midiEscrito(ex.nota)); }} />
        : (
          <View style={estilos.bloco} accessibilityLiveRegion="polite">
            <Texto forte>{resposta === certa ? tr('✓ Isso, é {0}.', certa) : tr('✕ Você disse {0}. É {1}, {2}.', resposta, certa, ondeFica(ex.nota, ex.clave))}</Texto>
            {resposta !== certa && <Texto suave>{DICA_CLAVE[ex.clave]}</Texto>}
            <Botao titulo={proximo(ultimo)} onPress={() => aoTerminar(resposta === certa ? 100 : 0)} />
            <VerOQueLeu clave={ex.clave} notas={so} />
          </View>
        )}
    </Cartao>
  );
}

/** Tocar as quatro notas em ordem, no tecladinho ou num teclado ligado. */
export function LerETocarNotas({ ex, titulo, ultimo, aoTerminar }: Props<'tocar'>) {
  const [leitura, setLeitura] = useState(COMECO);
  const parar = useRef(new Map<number, () => void>());
  const tocar = (n: number, comSom: boolean) => {
    if (comSom) { parar.current.get(n)?.(); parar.current.set(n, tocarNota(n, 1.2)); }
    setLeitura((e) => lerTecla(e, n, ex.notas));
  };
  // O teclado ligado por cabo já faz o próprio som.
  const { aparelho } = useMidi((e) => { if (e.tipo === 'toque') tocar(e.nota, false); }, ['teclado'], { semPedir: true });

  const { em, erros, errada, deprimeira } = leitura;
  const daVez = ex.notas[em];
  const situacoes = ex.notas.map((_, i): SituacaoDaNota => (i < em ? (deprimeira[i] ? 'certa' : 'tropeco') : i === em ? 'vez' : 'espera'));
  const nota = notaDaLeitura(leitura, ex.notas.length);
  // Com dois erros na mesma nota, a tecla certa aparece: travar não ensina.
  const mostrar = daVez && erros >= 2 ? [midiEscrito(daVez)] : [];
  return (
    <Cartao titulo={titulo}>
      <Texto forte>{tr('Leia e toque as quatro notas, sem pressa.')}</Texto>
      <Texto suave>{`${NOME_CLAVE[ex.clave]}. ${aparelho ? tr('Toque no {0} ou na tela.', aparelho) : tr('A oitava também conta.')}`}</Texto>
      <PautaDeNotas clave={ex.clave} notas={ex.notas} situacoes={situacoes} />
      {daVez && (
        <View accessibilityLiveRegion="polite">
          <Texto suave>{erros >= 2 ? tr('É {0}: a tecla está marcada.', nomeEscrito(daVez))
            : erros === 1 ? tr('Essa não. A nota da vez fica {0}. {1}', ondeFica(daVez, ex.clave), DICA_CLAVE[ex.clave])
              : tr('Nota {0} de {1}', em + 1, ex.notas.length)}</Texto>
        </View>
      )}
      {daVez && <Tecladinho notas={teclasDaLeitura(ex.notas)} alvo={mostrar} acertadas={[]} errada={errada} aoTocar={(n) => tocar(n, true)}
        aoSoltar={(n) => { parar.current.get(n)?.(); parar.current.delete(n); }} />}
      {!daVez && (
        <View style={estilos.bloco} accessibilityLiveRegion="polite">
          <TicoDiz humor={nota >= 75 ? 'animado' : 'desconfiado'}>
            {tr('Nota {0}. {1}. {2}', nota, ex.notas.map(nomeEscrito).join(', '), nota === 100 ? tr('Tudo de primeira.') : tr('O ○ marca as que você achou depois de errar.'))}
          </TicoDiz>
          <Botao titulo={proximo(ultimo)} onPress={() => aoTerminar(nota)} />
          <VerOQueLeu clave={ex.clave} notas={ex.notas} />
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({ bloco: { gap: espaco.p } });
