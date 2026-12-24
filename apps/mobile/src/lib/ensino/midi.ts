import { tr } from '@/lib/idioma';
import { useEffect, useRef, useState } from 'react';
import { ehModulo, horaDoEvento, lerEvento, temCaptador, type EventoMidi, type InstrumentoMidi } from './midi-eventos';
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

/** Quem estuda corda quase sempre usa o microfone: não vale pedir a permissão de MIDI só para procurar o módulo. */
const midiJaLiberado = () => navigator.permissions.query({ name: 'midi' as PermissionName }).then((p) => p.state === 'granted', () => false);

export function midiSuportado() {
  return typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;
}

/** Liga todas as entradas MIDI e chama `aoEvento` a cada nota dos instrumentos `aceitos`. Devolve o nome do aparelho ligado e, com o módulo de controle, a ligação para mandar luzes. `captador`: nome do módulo, se ele ouve as cordas. `semPedir`: só liga se o MIDI já estava liberado. */
export function useMidi(aoEvento: (e: EventoMidi) => void, aceitos: InstrumentoMidi[] = ['teclado'], { semPedir = false } = {}) {
  const [aparelho, setAparelho] = useState<string | null>(null);
  const [modulo, setModulo] = useState<LigacaoModulo | null>(null);
  const [captador, setCaptador] = useState<string | null>(null);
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
      if (!vivo) return;
      a?.inputs.forEach((entrada) => {
        if (!ehModulo(entrada.name)) return;
        entrada.onmidimessage = (m) => {
          const tem = m.data && temCaptador(m.data);
          if (tem !== null) setCaptador(tem ? entrada.name! : null);
        };
      });
      trocar([...(a?.outputs.values() ?? [])].find((s) => ehModulo(s.name) && s.state !== 'disconnected') ?? null);
    };
    const trocar = (saida: SaidaMidi | null) => {
      if (saida === (ligacao?.saida ?? null)) return;
      ligacao?.modulo.fechar();
      if (!saida) setCaptador(null);
      ligacao = saida && { saida, modulo: new LigacaoModulo((b) => saida.send(b)) };
      setModulo(ligacao?.modulo ?? null);
    };
    const ligar = () => {
      if (!acesso) return;
      const nomes: string[] = [];
      acesso.inputs.forEach((entrada) => {
        nomes.push(entrada.name ?? tr('Teclado MIDI'));
        entrada.onmidimessage = (m) => {
          if (!m.data) return;
          const evento = lerEvento(m.data, entrada.name ?? '', quais.current, horaDoEvento(m.timeStamp, performance.now()));
          if (evento) ref.current(evento);
        };
      });
      setAparelho(nomes[0] ?? null);
      void ligarModulo();
    };
    (semPedir ? midiJaLiberado() : Promise.resolve(true))
      .then((pode) => (pode && vivo ? pedirMidi(false) : null))
      .then((a) => { if (!vivo || !a) return; acesso = a; a.onstatechange = ligar; ligar(); })
      .catch(() => setErro(tr('O navegador não liberou o MIDI.')));
    return () => {
      vivo = false;
      ligacao?.modulo.fechar();
      acesso?.inputs.forEach((e) => { e.onmidimessage = null; });
      void completo?.then((a) => a?.inputs.forEach((e) => { e.onmidimessage = null; }));
      if (acesso) acesso.onstatechange = null;
    };
  }, [semPedir]);

  return { suportado: midiSuportado(), aparelho, modulo, captador, erro };
}
