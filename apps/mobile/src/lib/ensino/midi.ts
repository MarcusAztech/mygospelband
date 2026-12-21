import { useEffect, useRef, useState } from 'react';

/*
 * Teclado pelo MIDI no navegador (Web MIDI: Chrome, Edge e Android com Chrome).
 * Safari e iPhone não têm Web MIDI: aí o aluno usa o tecladinho da tela.
 */

export type EventoMidi = { tipo: 'toque' | 'solta'; nota: number; t: number };

interface EntradaMidi { name?: string | null; onmidimessage: ((e: { data: Uint8Array | null }) => void) | null }
interface AcessoMidi { inputs: Map<string, EntradaMidi>; onstatechange: (() => void) | null }

export function midiSuportado() {
  return typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;
}

/** Liga todas as entradas MIDI e chama `aoEvento` a cada nota. Devolve o nome do aparelho ligado. */
export function useMidi(aoEvento: (e: EventoMidi) => void) {
  const [aparelho, setAparelho] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const ref = useRef(aoEvento);
  ref.current = aoEvento;

  useEffect(() => {
    if (!midiSuportado()) return;
    let acesso: AcessoMidi | null = null;
    let vivo = true;
    const ligar = () => {
      if (!acesso) return;
      const nomes: string[] = [];
      acesso.inputs.forEach((entrada) => {
        nomes.push(entrada.name ?? 'Teclado MIDI');
        entrada.onmidimessage = (m) => {
          if (!m.data) return;
          const [status = 0, nota = 0, forca = 0] = m.data;
          const comando = status & 0xf0;
          const t = performance.now();
          if (comando === 0x90 && forca > 0) ref.current({ tipo: 'toque', nota, t });
          else if (comando === 0x80 || (comando === 0x90 && forca === 0)) ref.current({ tipo: 'solta', nota, t });
        };
      });
      setAparelho(nomes[0] ?? null);
    };
    (navigator as unknown as { requestMIDIAccess: () => Promise<AcessoMidi> }).requestMIDIAccess()
      .then((a) => { if (!vivo) return; acesso = a; a.onstatechange = ligar; ligar(); })
      .catch(() => setErro('O navegador não liberou o MIDI.'));
    return () => {
      vivo = false;
      acesso?.inputs.forEach((e) => { e.onmidimessage = null; });
      if (acesso) acesso.onstatechange = null;
    };
  }, []);

  return { suportado: midiSuportado(), aparelho, erro };
}
