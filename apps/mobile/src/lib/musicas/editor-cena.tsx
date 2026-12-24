import { tr } from '@/lib/idioma';
import { CORES_LUZ, type CenaLuz, type CorLuz, type DesenhoLuz, type MovimentoLuz, type ParteMapa } from '@mgb/contratos';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { cenaDaParte, NOME_COR_LUZ, NOME_DESENHO, NOME_MOVIMENTO, resumoCena } from './luz';

const INTENSIDADES = ['10', '30', '50', '70', '90', '100'];
const TROCAS = [['0', tr('Na hora')], ['1', '1 s'], ['2', '2 s'], ['4', '4 s'], ['6', '6 s'], ['10', '10 s']] as const;

/** Luz de uma parte do mapa. Fechada, mostra o resumo; a primeira mudança transforma a sugestão em escolha. */
export function EditorCena({ parte, bpm, aoMudar }: { parte: ParteMapa; bpm: number | null; aoMudar: (c: CenaLuz | undefined) => void }) {
  const [aberto, setAberto] = useState(false);
  const cena = cenaDaParte(parte, bpm);
  const por = (p: Partial<CenaLuz>) => aoMudar({ ...cena, ...p });

  // Até duas cores: a terceira entra no lugar da mais antiga; a última não sai.
  const tocarCor = (c: CorLuz) => {
    if (!cena.cores.includes(c)) return por({ cores: [...cena.cores, c].slice(-2) });
    if (cena.cores.length > 1) por({ cores: cena.cores.filter((x) => x !== c) });
  };

  return (
    <View style={{ gap: espaco.p }}>
      <Pressable accessibilityRole="button" aria-expanded={aberto} accessibilityLabel={tr('Luz de {0}: {1}', parte.parte, resumoCena(cena))}
        onPress={() => setAberto((a) => !a)} style={estilos.resumo}>
        {cena.cores.map((c) => <View key={c} style={[estilos.bola, { backgroundColor: CORES_LUZ[c], opacity: 0.3 + 0.7 * (cena.intensidade / 100) }]} />)}
        <Text style={estilos.textoResumo}>{tr('Luz: {0}{1}', resumoCena(cena), parte.cena ? '' : tr(' (sugestão)'))}</Text>
      </Pressable>
      {aberto && (
        <>
          <Texto suave>{tr('Uma ou duas cores')}</Texto>
          <View style={estilos.fila}>
            {(Object.keys(CORES_LUZ) as CorLuz[]).map((c) => {
              const ativa = cena.cores.includes(c);
              return (
                <Pressable key={c} accessibilityRole="checkbox" aria-checked={ativa} accessibilityLabel={NOME_COR_LUZ[c]}
                  onPress={() => tocarCor(c)} style={[estilos.cor, ativa && estilos.corAtiva]}>
                  <View style={[estilos.bolaGrande, { backgroundColor: CORES_LUZ[c] }]} />
                  <Text style={estilos.nomeCor}>{NOME_COR_LUZ[c]}</Text>
                </Pressable>
              );
            })}
          </View>
          {cena.cores.length > 1 && (
            <>
              <Texto suave>{tr('Onde fica cada cor: primeiro {0}, depois {1}', NOME_COR_LUZ[cena.cores[0]!].toLowerCase(), NOME_COR_LUZ[cena.cores[1]!].toLowerCase())}</Texto>
              <Pilulas opcoes={(Object.keys(NOME_DESENHO) as DesenhoLuz[]).map((d) => ({ valor: d, rotulo: NOME_DESENHO[d] }))} valor={cena.desenho ?? 'alternado'}
                aoEscolher={(desenho) => por({ desenho })} />
            </>
          )}
          <Texto suave>{tr('Intensidade')}</Texto>
          <Pilulas opcoes={INTENSIDADES.map((i) => ({ valor: i, rotulo: `${i}%` }))} valor={String(cena.intensidade)} aoEscolher={(i) => por({ intensidade: Number(i) })} />
          <Texto suave>{tr('Movimento')}</Texto>
          <Pilulas opcoes={(Object.keys(NOME_MOVIMENTO) as MovimentoLuz[]).map((m) => ({ valor: m, rotulo: NOME_MOVIMENTO[m] }))} valor={cena.movimento}
            aoEscolher={(movimento) => por({ movimento })} />
          <Texto suave>{tr('Tempo da troca')}</Texto>
          <Pilulas opcoes={TROCAS.map(([valor, rotulo]) => ({ valor: valor as string, rotulo }))} valor={String(cena.transicaoSegundos)}
            aoEscolher={(s) => por({ transicaoSegundos: Number(s) })} />
          {parte.cena && (
            <Pressable accessibilityRole="button" onPress={() => aoMudar(undefined)}><Text style={estilos.voltar}>{tr('Voltar para a sugestão')}</Text></Pressable>
          )}
        </>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  resumo: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36 },
  textoResumo: { flex: 1, fontFamily: fontes.textoForte, fontSize: 13, color: cores.primariaTexto },
  bola: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: cores.campoBorda },
  bolaGrande: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: cores.campoBorda },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  cor: { alignItems: 'center', gap: 2, padding: 6, minWidth: 64, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  corAtiva: { borderColor: cores.primaria, backgroundColor: cores.cartao },
  nomeCor: { fontFamily: fontes.textoMedio, fontSize: 11, color: cores.texto },
  voltar: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.textoSuave, paddingVertical: 8 },
});
