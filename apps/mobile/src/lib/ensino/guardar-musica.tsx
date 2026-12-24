import { tr } from '@/lib/idioma';
import { Platform } from 'react-native';
import { Acao } from '../musicas/campos-musica';
import { ABA_BLOQUEADA, abrirFolha } from '../musicas/imprimir';
import type { MusicaMontada } from './bateria-na-musica';
import { folhaDaMusica } from './folha-da-musica';
import { Guardados, type TipoGuardado } from './guardados';
import { escreverMusicas, guardarMusica, lerMusicas, MAXIMO_DE_MUSICAS, type MusicaGuardada } from './musicas-guardadas';

const MUSICAS: TipoGuardado<MusicaGuardada> = {
  chave: 'mgb.musicas-montadas', titulo: tr('Minhas músicas'), doNome: tr('Nome da música'), guardarEsta: tr('Guardar esta música'), varias: tr('músicas'),
  maximo: MAXIMO_DE_MUSICAS, ler: lerMusicas, escrever: escreverMusicas, guardar: guardarMusica,
};

/** Dar nome à música montada, guardar neste aparelho e abrir outra. */
export function GuardarMusica({ atual, aoAbrir }: { atual: MusicaMontada; aoAbrir: (m: MusicaMontada) => void }) {
  return (
    <Guardados tipo={MUSICAS} atual={atual} aoAbrir={({ partes, bpm, compasso }) => aoAbrir({ partes, bpm, compasso })}
      acoes={(nome, avisar) => Platform.OS === 'web' && (
        <Acao titulo={tr('Imprimir a folha')} rotulo={tr('Imprimir a folha com os acordes de cada compasso')} aoTocar={() => avisar(abrirFolha(folhaDaMusica(nome, atual)) ? null : { texto: ABA_BLOQUEADA, erro: true })} />
      )} />
  );
}
