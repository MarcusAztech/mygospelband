import { tr } from '@/lib/idioma';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Cartao, Texto } from '../componentes';
import { Acao, Fila } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { espaco } from '../tema';
import { termosDaAula } from './dicionario';
import { ExplicacaoDoTermo, useDicionario } from './explicacao-do-termo';

/** As palavras de música desta aula, explicadas sem sair dela. Some se não houver nenhuma ou se o dicionário não carregar. */
export function PalavrasDaAula({ aulaId }: { aulaId: string }) {
  const router = useRouter();
  const dicionario = useDicionario();
  const [aberto, setAberto] = useState<string | null>(null);
  const termos = termosDaAula(dicionario.data?.itens ?? [], aulaId);
  if (termos.length === 0) return null;
  const termo = termos.find((t) => t.id === aberto);
  return (
    <Cartao titulo={tr('Palavras desta aula')}>
      {!termo && <Texto suave>{tr('Toque em uma palavra para ver o que ela quer dizer.')}</Texto>}
      <Pilulas valor={aberto} aoEscolher={(id) => setAberto(id === aberto ? null : id)} opcoes={termos.map((t) => ({ valor: t.id, rotulo: t.termo }))} />
      {termo && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <ExplicacaoDoTermo key={termo.id} termo={termo} />
          <Fila><Acao titulo={tr('Ver no dicionário')} aoTocar={() => router.push(`/dicionario?termo=${termo.id}`)} /></Fila>
        </View>
      )}
    </Cartao>
  );
}
