import { tr } from '@/lib/idioma';
import type { Aula } from '@mgb/contratos';
import { useState } from 'react';
import { Platform } from 'react-native';
import { Botao } from '../campos';
import { Aviso } from '../musicas/campos-musica';
import { ABA_BLOQUEADA, abrirFolha } from '../musicas/imprimir';
import { folhaDaAula } from './folha-da-aula';

/** A aula no papel, para estudar longe da tela ou levar para a turma. Só no navegador. */
export function ImprimirAula({ aula }: { aula: Aula }) {
  const [bloqueada, setBloqueada] = useState(false);
  if (Platform.OS !== 'web') return null;
  return (
    <>
      <Botao secundario titulo={tr('Imprimir a aula')} onPress={() => setBloqueada(!abrirFolha(folhaDaAula(aula)))} />
      {bloqueada && <Aviso>{ABA_BLOQUEADA}</Aviso>}
    </>
  );
}
