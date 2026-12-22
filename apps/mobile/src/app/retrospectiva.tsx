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
  const fala = !r ? 'Juntando os números do ano…'
    : r.eu.encontros === 0 ? `Em ${r.ano} você ainda não tocou. Bora mudar isso?`
      : r.eu.encontros >= 20 ? `${r.eu.encontros} encontros em ${r.ano}! Você praticamente morou na igreja.`
        : `Em ${r.ano} você serviu em ${r.eu.encontros} ${r.eu.encontros === 1 ? 'encontro' : 'encontros'}. Valeu demais!`;
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Seu ano no ministério', headerLeft: () => <BotaoVoltar para="/ministerio" /> }} />
      <Pilulas opcoes={[anoAtual - 1, anoAtual].map((a) => ({ valor: String(a), rotulo: String(a) }))} valor={ano} aoEscolher={setAno} />
      <TicoDiz humor={humor}>{fala}</TicoDiz>
      {r && (
        <>
          {r.eu.encontros > 0 && (
            <Cartao titulo="Você">
              <View style={estilos.numeros}>
                <Numero valor={r.eu.encontros} rotulo="encontros" />
                <Numero valor={r.eu.musicasDiferentes} rotulo="músicas" />
                {r.eu.ensaios > 0 ? <Numero valor={r.eu.ensaios} rotulo="ensaios" />
                  : <Numero valor={r.eu.funcoes.length} rotulo={r.eu.funcoes.length === 1 ? 'função' : 'funções'} />}
              </View>
              {r.eu.mesMaisAtivo && <Texto>{`Mês mais corrido: ${r.eu.mesMaisAtivo}.`}</Texto>}
              {r.eu.primeiroEncontro && <Texto suave>{`Primeiro do ano: ${new Date(r.eu.primeiroEncontro).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })}.`}</Texto>}
              <Texto forte>Funções</Texto>
              <Lista itens={r.eu.funcoes} vazio="—" />
              <Texto forte>Músicas que você mais tocou</Texto>
              <Lista itens={r.eu.musicas} vazio="Nenhum repertório registrado." />
              {r.eu.ministerios.length > 1 && (<><Texto forte>Ministérios</Texto><Lista itens={r.eu.ministerios} vazio="—" /></>)}
            </Cartao>
          )}
          <Cartao titulo={igreja?.nome ?? 'A igreja'}>
            <View style={estilos.numeros}>
              <Numero valor={r.igreja.encontros} rotulo="encontros" />
              <Numero valor={r.igreja.pessoas} rotulo="servindo" />
              <Numero valor={r.igreja.musicasDiferentes} rotulo="músicas" />
            </View>
            <Texto forte>Mais tocadas nos cultos</Texto>
            <Lista itens={r.igreja.musicas} vazio="Nenhum repertório registrado." />
            {r.igreja.quemMaisServiu && (<><Texto forte>Quem mais serviu (só a liderança vê)</Texto><Lista itens={r.igreja.quemMaisServiu} vazio="—" /></>)}
          </Cartao>
          <Botao titulo="Mandar no grupo do WhatsApp" onPress={() => void Linking.openURL(`https://wa.me/?text=${encodeURIComponent(texto)}`)} />
          <Botao secundario titulo={copiado ? 'Copiado ✓' : Platform.OS === 'web' ? 'Copiar o texto' : 'Compartilhar'} onPress={() => void compartilhar()} />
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
