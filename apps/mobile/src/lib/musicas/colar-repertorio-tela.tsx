import type { Musica } from '@mgb/contratos';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Botao, Campo } from '@/lib/campos';
import { Texto } from '@/lib/componentes';
import { Pilulas } from '@/lib/pilulas';
import { espaco } from '@/lib/tema';
import { Acao, Aviso, Fila } from './campos-musica';
import { casarLista, linksDesconhecidos, versaoDoArtista } from './colar-repertorio';
import { comNomes } from './lista-colada';
import { NomesDosLinks } from './nomes-dos-links';

export interface Colada { musica: Musica; tom: string | null; versaoId: string | null }
const FORA = 'fora';

/** Cola a lista do grupo e o app acha cada música no catálogo. O que ele não tem certeza, pergunta. */
export function ColarRepertorio({ musicas, naLista, cabem, igrejaId, token, aoColar, aoFechar }: {
  musicas: Musica[]; naLista: string[]; cabem: number; igrejaId: string; token: string; aoColar: (l: Colada[]) => void; aoFechar: () => void;
}) {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  // O que a pessoa escolheu na mão, pela posição na lista. Mudou o texto, recomeça.
  const [escolhas, setEscolhas] = useState<Record<number, string>>({});
  const linhas = useMemo(() => casarLista(texto, musicas), [texto, musicas]);

  const semNome = useMemo(() => linksDesconhecidos(texto, musicas), [texto, musicas]);

  const vistas = new Set(naLista);
  const conferidas = linhas.map((l, n) => {
    const id = escolhas[n] ?? (l.certa ? l.opcoes[0]!.id : null);
    const musica = l.opcoes.find((m) => m.id === id) ?? null;
    const repetida = !!musica && vistas.has(musica.id);
    if (musica) vistas.add(musica.id);
    return { ...l, id, musica, repetida, falta: l.opcoes.length > 0 && id === null };
  });
  const vao = conferidas.flatMap((l) => (l.musica && !l.repetida ? [{ musica: l.musica, tom: l.tom, versaoId: l.versaoId ?? versaoDoArtista(l.musica, l.interprete)?.id ?? null }] : []));
  const duvidas = conferidas.filter((l) => l.falta).length;

  return (
    <View style={{ gap: espaco.p }}>
      <Texto suave>Cole a lista do grupo ou do bloco de notas, uma música por linha. O tom pode vir junto. Link do YouTube, do Spotify ou do Cifra Club também serve.</Texto>
      <Campo value={texto} onChangeText={(t) => { setTexto(t); setEscolhas({}); }} multiline accessibilityLabel="Lista do repertório"
        placeholder={'1. Nome da música (G)\n2. Outra música - F#m'} style={{ minHeight: 120, textAlignVertical: 'top' }} />
      <NomesDosLinks links={semNome} token={token} aoLer={(lidos) => { setTexto((t) => comNomes(t, lidos)); setEscolhas({}); }} />
      {conferidas.map((l, n) => (
        <View key={n} style={{ gap: 6 }}>
          <Texto forte>{[l.titulo, l.tom].filter(Boolean).join(' · ')}</Texto>
          {l.repetida && <Texto suave>Já está na lista.</Texto>}
          {l.exata && !l.repetida && <Texto suave>{`✓ ${l.opcoes[0]!.titulo}`}</Texto>}
          {l.opcoes.length > 0 && !l.exata && (
            <>
              {l.falta && <Texto suave>É uma destas?</Texto>}
              <Pilulas opcoes={[...l.opcoes.map((m) => ({ valor: m.id, rotulo: m.titulo })), { valor: FORA, rotulo: 'Nenhuma' }]} valor={l.id}
                aoEscolher={(id) => setEscolhas((e) => ({ ...e, [n]: id }))} />
            </>
          )}
          {(l.opcoes.length === 0 || l.id === FORA) && (
            <>
              <Texto suave>Não achei no catálogo da igreja.</Texto>
              <Fila><Acao titulo={`Cadastrar "${l.titulo}"`} aoTocar={() => router.push({ pathname: '/musica-nova', params: { igrejaId, titulo: l.titulo, repertorio: '1' } })} /></Fila>
            </>
          )}
        </View>
      ))}
      {vao.length > cabem && <Aviso>{`Cabem mais ${cabem} neste repertório.`}</Aviso>}
      {duvidas > 0 && <Texto suave>{duvidas === 1 ? 'Falta escolher 1 música.' : `Falta escolher ${duvidas} músicas.`}</Texto>}
      <Botao secundario titulo={vao.length > 0 ? `Pôr ${vao.length} ${vao.length === 1 ? 'música' : 'músicas'} no repertório` : 'Pôr no repertório'}
        desabilitado={vao.length === 0 || vao.length > cabem || duvidas > 0} onPress={() => aoColar(vao)} />
      <Fila><Acao titulo="Fechar" rotulo="Fechar a lista colada" aoTocar={aoFechar} /></Fila>
    </View>
  );
}
