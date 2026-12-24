import { tr } from '@/lib/idioma';
import type { Letra } from '@mgb/contratos';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { cores, espaco, fontes } from '../tema';
import { Acao, Redondo } from './campos-musica';
import { acordeEmGrau } from './cifra-em-graus';
import { voltasPara } from './espontaneo';
import { BarraDoFundo, LigarFundo } from './fundo-continuo';
import { useFundo } from './usar-fundo';
import { VerAcorde } from './ver-acorde';

/** Quando alguém ministra ou ora e a banda segue tocando: uma volta de acordes grande na tela, no tom da música. */
export function Espontaneo({ tom, tomDaMao = tom, letra = null, controle }: {
  tom: string | null;
  /** Tom dos acordes que a mão faz, com capotraste. */
  tomDaMao?: string | null;
  letra?: Pick<Letra, 'conteudo' | 'tom'> | null;
  /** Quando outra parte da tela também abre. */
  controle?: [boolean, (aberto: boolean) => void];
}) {
  const proprio = useState(false);
  const [aberto, setAberto] = controle ?? proprio;
  const [qual, setQual] = useState(0);
  const [acorde, setAcorde] = useState<string | null>(null);
  const voltas = useMemo(() => voltasPara(tomDaMao, letra), [tomDaMao, letra]);
  // A lista muda com o tom e com a música: o que não existe mais volta para a primeira.
  const volta = voltas[qual] ?? voltas[0];
  if (!volta) return null;
  return (
    <>
      <View style={{ alignItems: 'flex-start' }}><Acao titulo={tr('Momento espontâneo')} rotulo={tr('Momento espontâneo: ver uma volta de acordes para seguir tocando')} aoTocar={() => setAberto(true)} /></View>
      {aberto && (
        <Modal visible animationType="fade" supportedOrientations={['portrait', 'landscape']} onRequestClose={() => setAberto(false)}>
          <ScrollView style={{ backgroundColor: cores.fundo }} contentContainerStyle={estilos.conteudo}>
            <View style={estilos.topo}>
              <View style={{ flex: 1 }}>
                <Text accessibilityRole="header" style={estilos.titulo}>{tr('Espontâneo em {0}', tom)}</Text>
                {tomDaMao !== tom && <Texto suave>{tr('Com o capotraste, a mão toca em {0}.', tomDaMao)}</Texto>}
              </View>
              <Redondo rotulo={tr('Voltar para a música')} texto="✕" aoTocar={() => setAberto(false)} />
            </View>
            <View style={estilos.volta}>
              {volta.acordes.map((a, i) => (
                <Pressable key={i} accessibilityRole="button" accessibilityLabel={tr('Acorde {0}, ver como se faz', a)} onPress={() => setAcorde(a)} style={estilos.acorde}>
                  <Text style={estilos.nome} numberOfLines={1} adjustsFontSizeToFit>{a}</Text>
                  <Texto suave>{acordeEmGrau(a, tomDaMao)}</Texto>
                </Pressable>
              ))}
            </View>
            <Texto suave>{tr('Repita quantas vezes precisar. Toque num acorde para ver como se faz.')}</Texto>
            <Pilulas opcoes={voltas.map((v, i) => ({ valor: String(i), rotulo: v.nome }))} valor={String(voltas.indexOf(volta))} aoEscolher={(v) => setQual(Number(v))} />
            <LigarFundo tom={tom} />
            <BarraDoFundo tom={tom} />
          </ScrollView>
          {acorde && <VerAcorde acorde={acorde} mudo aoFechar={() => setAcorde(null)} />}
        </Modal>
      )}
    </>
  );
}

/** Fora de uma música: o tom é o do fundo que está tocando. */
export const EspontaneoDoFundo = () => <Espontaneo tom={useFundo().tom} />;

const estilos = StyleSheet.create({
  conteudo: { flexGrow: 1, padding: espaco.m, gap: espaco.m, width: '100%', maxWidth: 900, alignSelf: 'center' },
  topo: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  titulo: { fontFamily: fontes.titulo, fontSize: 22, color: cores.texto },
  volta: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  acorde: { flexGrow: 1, flexBasis: '45%', minHeight: 120, alignItems: 'center', justifyContent: 'center', padding: espaco.p, borderRadius: 20, backgroundColor: cores.cartao },
  nome: { fontFamily: fontes.titulo, fontSize: 52, color: cores.primariaTexto },
});
