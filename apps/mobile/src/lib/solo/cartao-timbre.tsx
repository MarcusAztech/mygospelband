import type { TimbreDoSolo } from '@mgb/contratos';
import { StyleSheet, Text, View } from 'react-native';
import { Cartao } from '../componentes';
import { Redondo } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { type Ajustes, TIMBRES, timbreDe } from './timbre';

const BOTOES: { chave: keyof Ajustes; nome: string }[] = [
  { chave: 'distorcao', nome: 'Distorção' }, { chave: 'eco', nome: 'Eco' }, { chave: 'sala', nome: 'Sala' }, { chave: 'base', nome: 'Volume da base' },
];

/** O amplificador: muda na hora, com o solo tocando. */
export function CartaoTimbre({ ajustes, aoMudar }: { ajustes: Ajustes; aoMudar: (a: Ajustes) => void }) {
  return (
    <Cartao titulo="Timbre">
      <Pilulas<TimbreDoSolo> valor={timbreDe(ajustes)} opcoes={(Object.keys(TIMBRES) as TimbreDoSolo[]).map((t) => ({ valor: t, rotulo: TIMBRES[t].nome }))}
        aoEscolher={(t) => aoMudar({ ...ajustes, ...TIMBRES[t].ajustes })} />
      {BOTOES.map(({ chave, nome }) => {
        const valor = ajustes[chave];
        const mudar = (quanto: number) => aoMudar({ ...ajustes, [chave]: Math.round(Math.min(1, Math.max(0, valor + quanto)) * 100) / 100 });
        const falado = `${Math.round(valor * 100)}%`;
        return (
          <View key={chave} style={estilos.linha}>
            <Text style={estilos.nome}>{nome}</Text>
            <Redondo rotulo={`Diminuir ${nome.toLowerCase()}`} texto="−" aoTocar={() => mudar(-0.1)} />
            <Text style={estilos.valor} accessibilityLiveRegion="polite" accessibilityLabel={`${nome} em ${falado}`}>{falado}</Text>
            <Redondo rotulo={`Aumentar ${nome.toLowerCase()}`} texto="+" aoTocar={() => mudar(0.1)} />
          </View>
        );
      })}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  nome: { flex: 1, fontFamily: fontes.textoMedio, fontSize: 15, color: cores.texto },
  valor: { width: 48, textAlign: 'center', fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
});
