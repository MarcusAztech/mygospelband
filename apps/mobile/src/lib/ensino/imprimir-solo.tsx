import { tr } from '@/lib/idioma';
import { useState } from 'react';
import { Platform } from 'react-native';
import { Botao } from '../campos';
import { Aviso } from '../musicas/campos-musica';
import { ABA_BLOQUEADA, abrirFolha } from '../musicas/imprimir';
import { folhaDoSolo } from './folha-do-solo';

/** O solo inteiro no papel, no instrumento escolhido. Só no navegador. */
export function ImprimirSolo({ solo, onde, titulo, nome }: { solo: Parameters<typeof folhaDoSolo>[0]; onde: Parameters<typeof folhaDoSolo>[1]; titulo: string; nome: (nota: number) => string }) {
  const [bloqueada, setBloqueada] = useState(false);
  if (Platform.OS !== 'web') return null;
  return (
    <>
      <Botao secundario titulo={onde === 'teclado' ? tr('Imprimir todas as frases') : tr('Imprimir a tablatura inteira')} onPress={() => setBloqueada(!abrirFolha(folhaDoSolo(solo, onde, titulo, nome)))} />
      {bloqueada && <Aviso>{ABA_BLOQUEADA}</Aviso>}
    </>
  );
}
