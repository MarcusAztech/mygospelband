import { useEffect, useRef, useState } from 'react';
import { ehModulo, horaDoEvento, lerEvento, type EventoMidi, type InstrumentoMidi } from './midi-eventos';
import { LigacaoModulo } from './modulo';

/*
 * Teclado pelo MIDI no navegador (Web MIDI: Chrome, Edge e Android com Chrome).
 * Safari e iPhone não têm Web MIDI: aí o aluno usa o tecladinho da tela.
 */

export type { EventoMidi };

interface EntradaMidi { name?: string | null; onmidimessage: ((e: { data: Uint8Array | null; timeStamp?: number }) => void) | null }
interface SaidaMidi { name?: string | null; state?: string; send: (dados: Uint8Array) => void }
interface AcessoMidi { inputs: Map<string, EntradaMidi>; outputs: Map<string, SaidaMidi>; onstatechange: (() => void) | null }

const pedirMidi = (sysex: boolean) =>
  (navigator as unknown as { requestMIDIAccess: (o: { sysex: boolean }) => Promise<AcessoMidi> }).requestMIDIAccess({ sysex });

export function midiSuportado() {
  return typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;
}

/** Liga todas as entradas MIDI e chama `aoEvento` a cada nota dos instrumentos `aceitos`. Devolve o nome do aparelho ligado e, com o módulo de controle, a ligação para mandar luzes. */
export function useMidi(aoEvento: (e: EventoMidi) => void, aceitos: InstrumentoMidi[] = ['teclado']) {
  const [aparelho, setAparelho] = useState<string | null>(null);
  const [modulo, setModulo] = useState<LigacaoModulo | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const ref = useRef(aoEvento);
  ref.current = aoEvento;
  const quais = useRef(aceitos);
  quais.current = aceitos;

  useEffect(() => {
    if (!midiSuportado()) return;
    let acesso: AcessoMidi | null = null;
    let vivo = true;
    let ligacao: { saida: SaidaMidi; modulo: LigacaoModulo } | null = null;
    /** Os comandos do módulo exigem uma permissão a mais (SysEx), pedida só quando ele aparece. */
    let completo: Promise<AcessoMidi | null> | null = null;
    const ligarModulo = async () => {
      if (!acesso || ![...acesso.inputs.values()].some((e) => ehModulo(e.name))) { trocar(null); return; }
      completo ??= pedirMidi(true).catch(() => null);
      const a = await completo;
      if (vivo) trocar([...(a?.outputs.values() ?? [])].find((s) => ehModulo(s.name) && s.state !== 'disconnected') ?? null);
    };
    const trocar = (saida: SaidaMidi | null) => {
      if (saida === (ligacao?.saida ?? null)) return;
      ligacao?.modulo.fechar();
      ligacao = saida && { saida, modulo: new LigacaoModulo((b) => saida.send(b)) };
      setModulo(ligacao?.modulo ?? null);
    };
    const ligar = () => {
      if (!acesso) return;
      const nomes: string[] = [];
      acesso.inputs.forEach((entrada) => {
        nomes.push(entrada.name ?? 'Teclado MIDI');
        entrada.onmidimessage = (m) => {
          if (!m.data) return;
          const evento = lerEvento(m.data, entrada.name ?? '', quais.current, horaDoEvento(m.timeStamp, performance.now()));
          if (evento) ref.current(evento);
        };
      });
      setAparelho(nomes[0] ?? null);
      void ligarModulo();
    };
    pedirMidi(false)
      .then((a) => { if (!vivo) return; acesso = a; a.onstatechange = ligar; ligar(); })
      .catch(() => setErro('O navegador não liberou o MIDI.'));
    return () => {
      vivo = false;
      ligacao?.modulo.fechar();
      acesso?.inputs.forEach((e) => { e.onmidimessage = null; });
      if (acesso) acesso.onstatechange = null;
    };
  }, []);

  return { suportado: midiSuportado(), aparelho, modulo, erro };
}
