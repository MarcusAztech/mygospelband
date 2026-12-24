import { tr } from '@/lib/idioma';
import { StyleSheet, Text, View } from 'react-native';
import { cores, fontes } from '../tema';
import { nomeNota, notaDaCorda } from './avaliacao';
import { useCanhoto } from './canhoto';
import { peloTeclado } from './pelo-teclado';
import { estadoDaNota, rotuloNoDesenho, SINAL_NOTA } from './sinal';

/*
 * Braço do instrumento, na posição de uma tablatura: a corda 1 (mais fina) em cima.
 * Para canhoto, as casas crescem para a esquerda, como a pessoa vê o próprio braço.
 * Mostra onde apertar e serve para treinar sem instrumento.
 */

const SO_WEB = { cursor: 'pointer', userSelect: 'none', touchAction: 'manipulation' } as object;
const COM_BOLINHA = new Set([3, 5, 7, 9, 12]);

/** O dedo pedido já aparece pela bolinha com o nome; certo e errado ganham também o sinal. */
const DEDO = {
  certa: { fundo: cores.certo, texto: cores.sobreCerto },
  errada: { fundo: cores.alerta, texto: cores.sobreAlerta },
  pedida: { fundo: cores.primaria, texto: cores.sobrePrimaria },
};

export interface Posicao { corda: number; casa: number }

/** Casas mostradas: do começo do braço até a 4ª, ou o trecho onde estão as notas. */
export function casasPara(posicoes: Posicao[]): number[] {
  const apertadas = posicoes.map((p) => p.casa).filter((c) => c > 0);
  const ate = Math.max(4, ...apertadas);
  const de = ate <= 5 ? 1 : Math.min(...apertadas);
  const casas = Array.from({ length: Math.max(ate, de + 3) - de + 1 }, (_, i) => de + i);
  return de === 1 || posicoes.some((p) => p.casa === 0) ? [0, ...casas] : casas;
}

export function Braco({ afinacao, casas, alvo, abafadas = [], acertadas, errada, aoTocar, nome = nomeNota, tonica, acesa, escrito = nome, dedoEm, destaque = [] }: {
  afinacao: number[]; casas: number[]; alvo: Posicao[]; abafadas?: number[]; acertadas: number[]; errada: number | null;
  /** A posição serve a quem precisa saber a corda: a mesma nota existe em mais de um lugar. */
  aoTocar: (nota: number, onde: Posicao) => void;
  /** Nome da nota apertada, quando o acorde pede outro: Sol# em vez de Lá♭. */
  nome?: (nota: number) => string;
  /** No desenho de uma escala, a nota (de 0 a 11) que dá nome a ela: vai num quadrado. */
  tonica?: number;
  /** Para o leitor de tela: o que é cada nota acesa, quando não é um pedido nem uma escala. */
  acesa?: (nota: number) => string;
  /** O que vai escrito na bolinha, quando não é o nome da nota: o dedo que aperta. */
  escrito?: (nota: number) => string;
  /** O número do dedo, no canto da bolinha pedida. */
  dedoEm?: (onde: Posicao) => number | null;
  /** Com o acorde inteiro à vista, os lugares que mudam de cor: a nota que soa agora ou o dedo que fica parado. */
  destaque?: Posicao[];
}) {
  const cordas = afinacao.map((_, i) => i + 1);
  const canhoto = useCanhoto();
  const linha = [estilos.linha, canhoto && estilos.linhaCanhota];
  return (
    <View style={[estilos.caixa, canhoto && estilos.caixaCanhota]} accessibilityLabel={tr('Braço do instrumento na tela')}>
      {cordas.map((corda) => (
        <View key={corda} style={linha}>
          <Text style={estilos.nome}>{nomeNota(notaDaCorda(afinacao, corda, 0))}</Text>
          {casas.map((casa) => {
            const nota = notaDaCorda(afinacao, corda, casa);
            const pedida = alvo.some((p) => p.corda === corda && p.casa === casa);
            // A mesma nota existe em mais de um lugar: só a posição pedida acende; a errada aparece em todas.
            const estado = estadoDaNota(nota, { alvo: pedida ? [nota] : [], acertadas: pedida ? acertadas : [], errada });
            const dedo = (estado === 'pedida' && dedoEm?.({ corda, casa })) || undefined;
            const destacada = estado === 'pedida' && destaque.some((p) => p.corda === corda && p.casa === casa);
            const muda = casa === 0 && abafadas.includes(corda);
            return (
              <View key={casa} role="button" tabIndex={0} {...(peloTeclado(() => aoTocar(nota, { corda, casa })) as object)} aria-label={rotuloNoDesenho(tr('Corda {0}, {1}, {2}', corda, casa === 0 ? tr('solta') : tr('casa {0}', casa), nome(nota)), estado, nota, tonica, acesa?.(nota), dedo)}
                onPointerDown={() => aoTocar(nota, { corda, casa })} style={[estilos.casa, canhoto && estilos.casaCanhota, casa === 0 && (canhoto ? estilos.soltaCanhota : estilos.solta), SO_WEB]}>
                <View style={[estilos.corda, { height: 1 + corda * 0.5 }]} />
                {estado && (
                  <View style={[estilos.dedo, { backgroundColor: destacada ? cores.ambar : DEDO[estado].fundo }, nota % 12 === tonica && estilos.tonica]}>
                    <Text style={[estilos.textoDedo, { color: destacada ? cores.sobreAmbar : DEDO[estado].texto }]}>{estado === 'pedida' ? escrito(nota) : `${nome(nota)} ${SINAL_NOTA[estado]}`}</Text>
                    {dedo && <Text style={[estilos.numeroDoDedo, nota % 12 === tonica && estilos.dedoNaTonica]}>{dedo}</Text>}
                  </View>
                )}
                {muda && <Text style={estilos.muda}>✕</Text>}
              </View>
            );
          })}
        </View>
      ))}
      <View style={linha}>
        <Text style={estilos.nome} />
        {casas.map((casa) => (
          <Text key={casa} style={[estilos.numero, COM_BOLINHA.has(casa) && { color: cores.primariaTexto }]}>
            {casa === 0 ? tr('solta') : `${casa}${COM_BOLINHA.has(casa) ? ' •' : ''}`}
          </Text>
        ))}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { borderRadius: 16, backgroundColor: cores.neutroSuave, paddingVertical: 8, paddingRight: 8 },
  linha: { flexDirection: 'row', alignItems: 'center' },
  nome: { width: 36, textAlign: 'center', fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave },
  casa: { flex: 1, height: 36, justifyContent: 'center', alignItems: 'center', borderRightWidth: 2, borderColor: cores.campoBorda },
  solta: { borderRightWidth: 5 },
  caixaCanhota: { paddingRight: 0, paddingLeft: 8 },
  linhaCanhota: { flexDirection: 'row-reverse' },
  casaCanhota: { borderRightWidth: 0, borderLeftWidth: 2 },
  soltaCanhota: { borderLeftWidth: 5 },
  corda: { position: 'absolute', left: 0, right: 0, backgroundColor: cores.textoSuave },
  dedo: { minWidth: 30, height: 28, paddingHorizontal: 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tonica: { borderRadius: 5, borderWidth: 3, borderColor: cores.texto },
  textoDedo: { fontFamily: fontes.textoForte, fontSize: 12 },
  numeroDoDedo: { position: 'absolute', top: -7, left: -9, width: 17, height: 17, lineHeight: 15, borderRadius: 9, borderWidth: 1, borderColor: cores.primaria, backgroundColor: cores.cartao, color: cores.primariaTexto, fontFamily: fontes.textoForte, fontSize: 11, textAlign: 'center' },
  /** A borda do quadrado empurra o canto para dentro. */
  dedoNaTonica: { top: -10, left: -13 },
  muda: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.alerta, backgroundColor: cores.neutroSuave, paddingHorizontal: 4 },
  numero: { flex: 1, textAlign: 'center', fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave, paddingTop: 4 },
});
