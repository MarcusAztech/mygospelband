import { useEffect, useState } from 'react';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import type { Vez } from './acompanhamento';
import { seguinteDoAquecimento, voltasEmUmMinuto } from './aquecer-maos';

export type EstadoDoAquecimento = 'nao' | 'aquecendo' | 'pronto';

/** Troca o exercício sozinho a cada minuto. A troca recomeça a contagem, que serve de respiro. */
export function useAquecimento({ ids, id, vez, tempos, bpm, trocar, parar }: {
  ids: string[]; id: string; vez: Vez | null; tempos: number; bpm: number; trocar: (id: string) => void; parar: () => void;
}) {
  const [estado, setEstado] = useState<EstadoDoAquecimento>('nao');
  // Só quando o som anda: logo depois da troca, `vez` ainda é a do exercício anterior e pularia mais um.
  useEffect(() => {
    if (estado !== 'aquecendo' || !vez) return;
    const proximo = seguinteDoAquecimento(ids, id, vez.compasso, voltasEmUmMinuto(tempos, bpm));
    if (proximo === null) { setEstado('pronto'); parar(); } else if (proximo !== id) trocar(proximo);
  }, [vez]);
  return [estado, setEstado] as const;
}

export function BotaoDeAquecer({ estado, tocando, ids, id, aoComecar }: { estado: EstadoDoAquecimento; tocando: boolean; ids: string[]; id: string; aoComecar: () => void }) {
  if (tocando) return estado === 'aquecendo' ? <Texto forte>{`Aquecendo: exercício ${ids.indexOf(id) + 1} de ${ids.length}. Troca sozinho.`}</Texto> : null;
  return (
    <>
      {estado === 'pronto' && <Texto forte>Pronto: mãos aquecidas.</Texto>}
      <Botao secundario titulo={`Aquecer: ${ids.length} minutos, um de cada`} onPress={aoComecar} />
    </>
  );
}
