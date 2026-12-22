import { StyleSheet, Text, View } from 'react-native';
import { AFINACAO_VIOLAO, lerAcorde } from '../musicas/acorde';
import { cores, espaco, fontes } from '../tema';
import { nomeNota } from './avaliacao';
import { Braco, casasPara } from './braco';
import { tocarNota } from './som';

/** A posição da mão no violão. `casas` vai da corda mais grossa para a mais fina; nulo é corda que não se toca. */
export function FormaDoAcorde({ acorde: { nome, casas } }: { acorde: { nome: string; casas: (number | null)[] } }) {
  const alvo = casas.flatMap((casa, i) => (casa === null ? [] : [{ corda: 6 - i, casa }]));
  const visiveis = casasPara(alvo);
  const nomes = lerAcorde(nome)?.nomes;
  return (
    <View style={{ gap: espaco.p }}>
      <Text style={estilos.nome}>{nome}</Text>
      <Braco afinacao={AFINACAO_VIOLAO} casas={visiveis[0] === 0 ? visiveis : [0, ...visiveis]} alvo={alvo} acertadas={[]} errada={null}
        abafadas={casas.flatMap((casa, i) => (casa === null ? [6 - i] : []))} aoTocar={(n) => { tocarNota(n, 1); }} nome={(n) => nomes?.[n % 12] ?? nomeNota(n)} />
    </View>
  );
}

const estilos = StyleSheet.create({ nome: { fontFamily: fontes.textoForte, fontSize: 18, color: cores.texto } });
