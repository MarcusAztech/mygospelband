import { tr, LOCALE } from '@/lib/idioma';
import { textoDaRetrospectiva } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, Share, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { anoDaRetrospectiva } from '@/lib/ministerio/retrospectiva-hoje';
import { BotaoVoltar } from '@/lib/voltar';

const anoAtual = new Date(Date.now() - 3 * 3600_000).getUTCFullYear();

function Numero({ valor, rotulo }: { valor: number; rotulo: string }) {
  return (
    <View style={estilos.numero}>
      <Text style={estilos.numeroValor}>{valor}</Text>
      <Text style={estilos.numeroRotulo}>{rotulo}</Text>
    </View>
  );
}

function Lista({ itens, vazio }: { itens: { nome: string; vezes: number }[]; vazio: string }) {
  if (!itens.length) return <Texto suave>{vazio}</Texto>;
  return <>{itens.map((i, n) => <Texto key={i.nome}>{`${n + 1}. ${i.nome} · ${i.vezes}x`}</Texto>)}</>;
}

/** "Seu ano no ministério": números da pessoa e da igreja, com texto pronto para o grupo. */
export default function TelaRetrospectiva() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igreja, igrejaId } = useIgreja(params.igrejaId);
  const [ano, setAno] = useState(String(anoDaRetrospectiva() ?? anoAtual));
  const q = useQuery({ queryKey: ['retrospectiva', igrejaId, ano], queryFn: () => api.retrospectiva(token!, igrejaId!, Number(ano)), enabled: !!token && !!igrejaId });
  const r = q.data;
  const [copiado, setCopiado] = useState(false);
  const texto = r ? textoDaRetrospectiva(r, igreja?.nome ?? 'igreja') : '';
  const compartilhar = async () => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(texto).catch(() => undefined);
      setCopiado(true);
    } else await Share.share({ message: texto }).catch(() => undefined);
  };
  const humor = !r ? 'sorrindo' : r.eu.encontros >= 20 ? 'animado' : 'sorrindo';
  const fala = !r ? tr('Juntando os números do ano…')
    : r.eu.encontros === 0 ? tr('Em {0} você ainda não tocou. Bora mudar isso?', r.ano)
      : r.eu.encontros >= 20 ? tr('{0} encontros em {1}! Você praticamente morou na igreja.', r.eu.encontros, r.ano)
        : tr('Em {0} você serviu em {1} {2}. Valeu demais!', r.ano, r.eu.encontros, r.eu.encontros === 1 ? 'encontro' : 'encontros');
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Seu ano no ministério'), headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      <Pilulas opcoes={[anoAtual - 1, anoAtual].map((a) => ({ valor: String(a), rotulo: String(a) }))} valor={ano} aoEscolher={setAno} />
      <TicoDiz humor={humor}>{fala}</TicoDiz>
      {r && (
        <>
          {r.eu.encontros > 0 && (
            <Cartao titulo={tr('Você')}>
              <View style={estilos.numeros}>
                <Numero valor={r.eu.encontros} rotulo={tr('encontros')} />
                <Numero valor={r.eu.musicasDiferentes} rotulo={tr('músicas')} />
                {r.eu.ensaios > 0 ? <Numero valor={r.eu.ensaios} rotulo={tr('ensaios')} />
                  : <Numero valor={r.eu.funcoes.length} rotulo={r.eu.funcoes.length === 1 ? tr('função') : tr('funções')} />}
              </View>
              {r.eu.mesMaisAtivo && <Texto>{tr('Mês mais corrido: {0}.', r.eu.mesMaisAtivo)}</Texto>}
              {r.eu.primeiroEncontro && <Texto suave>{tr('Primeiro do ano: {0}.', new Date(r.eu.primeiroEncontro).toLocaleDateString(LOCALE, { day: '2-digit', month: 'long' }))}</Texto>}
              <Texto forte>{tr('Funções')}</Texto>
              <Lista itens={r.eu.funcoes} vazio="—" />
              <Texto forte>{tr('Músicas que você mais tocou')}</Texto>
              <Lista itens={r.eu.musicas} vazio={tr('Nenhum repertório registrado.')} />
              {r.eu.ministerios.length > 1 && (<><Texto forte>{tr('Ministérios')}</Texto><Lista itens={r.eu.ministerios} vazio="—" /></>)}
            </Cartao>
          )}
          <Cartao titulo={igreja?.nome ?? tr('A igreja')}>
            <View style={estilos.numeros}>
              <Numero valor={r.igreja.encontros} rotulo={tr('encontros')} />
              <Numero valor={r.igreja.pessoas} rotulo={tr('servindo')} />
              <Numero valor={r.igreja.musicasDiferentes} rotulo={tr('músicas')} />
            </View>
            <Texto forte>{tr('Mais tocadas nos cultos')}</Texto>
            <Lista itens={r.igreja.musicas} vazio={tr('Nenhum repertório registrado.')} />
            {r.igreja.quemMaisServiu && (<><Texto forte>{tr('Quem mais serviu (só a liderança vê)')}</Texto><Lista itens={r.igreja.quemMaisServiu} vazio="—" /></>)}
          </Cartao>
          <Botao titulo={tr('Mandar no grupo do WhatsApp')} onPress={() => void Linking.openURL(`https://wa.me/?text=${encodeURIComponent(texto)}`)} />
          <Botao secundario titulo={copiado ? tr('Copiado ✓') : Platform.OS === 'web' ? tr('Copiar o texto') : tr('Compartilhar')} onPress={() => void compartilhar()} />
        </>
      )}
      {q.isError && <Texto>{q.error.message}</Texto>}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  numeros: { flexDirection: 'row', gap: espaco.p },
  numero: { flex: 1, alignItems: 'center', paddingVertical: espaco.m, borderRadius: raio.campo, backgroundColor: cores.primariaClara },
  numeroValor: { fontFamily: fontes.titulo, fontSize: 30, color: cores.primariaTexto },
  numeroRotulo: { fontFamily: fontes.texto, fontSize: 13, color: cores.textoSuave, textAlign: 'center' },
});
