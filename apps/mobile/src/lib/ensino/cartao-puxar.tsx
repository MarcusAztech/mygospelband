import { tr } from '@/lib/idioma';
import type { MusicaParaPuxar } from '@mgb/contratos';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Acao, Aviso, Fila } from '../musicas/campos-musica';
import { AreaDeBater } from './area-de-bater';
import { atrasoDoSom } from './atraso-do-som';
import { avaliarPuxada, pulsosParaOuvir, type Puxada, TOQUES_PARA_PUXAR } from './puxar';
import { tocarSons } from './som';

const NOTA_FORTE = 96, NOTA_FRACA = 89;
/** Silêncio entre um som e o outro, e antes de a pessoa puxar. */
const ENTRE_MS = 1200, ESPERA_MS = 3000;

type Fase = 'pronto' | 'ouvindo' | 'meio' | 'espera' | 'batendo' | 'feito';
const DIZ: Record<Exclude<Fase, 'pronto' | 'batendo' | 'feito'>, { sinal: string; texto: string }> = {
  ouvindo: { sinal: '👂', texto: tr('Este é o andamento. Só ouça.') },
  meio: { sinal: '🎵', texto: tr('Agora é outra música. Não perca a sua.') },
  espera: { sinal: '🤫', texto: tr('Lembre do andamento...') },
};

export const nomeParaPuxar = ({ titulo, bpm, compasso }: MusicaParaPuxar) =>
  `${titulo ?? `${bpm} BPM`}${compasso === '4/4' ? '' : ` (${compasso})`}`;

/** Uma música: ouvir (ou não), puxar batendo, e ver o quanto passou ou faltou. */
export function CartaoPuxar({ musica, etapa, total, aoConferir, aoAvancar }: {
  musica: MusicaParaPuxar; etapa: number; total: number; aoConferir: (p: Puxada) => void; aoAvancar: () => void;
}) {
  const { bpm, pulsos, ouvir, noMeio } = musica;
  const [fase, setFase] = useState<Fase>('pronto');
  const [batidas, setBatidas] = useState(0);
  const [puxada, setPuxada] = useState<Puxada | null>(null);
  const [semSom, setSemSom] = useState(false);
  const toques = useRef<number[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const calar = useRef<(() => void) | null>(null);

  const limpar = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; calar.current?.(); calar.current = null; }, []);
  useEffect(() => limpar, [limpar]);

  /** Toca o andamento e devolve quanto dura, em ms, ou nulo se o aparelho não toca. */
  const tocar = (qual: number, porCompasso: number): number | null => {
    calar.current?.();
    const intervalo = 60 / qual;
    const quantos = pulsosParaOuvir(porCompasso);
    calar.current = tocarSons(Array.from({ length: quantos }, (_, i) => ({ nota: i % porCompasso === 0 ? NOTA_FORTE : NOTA_FRACA, em: i * intervalo, dura: 0.12, volume: 0.3 })));
    return calar.current && quantos * intervalo * 1000 + atrasoDoSom();
  };
  const depois = (ms: number, fazer: () => void) => { timers.current.push(setTimeout(fazer, ms)); };
  const puxar = () => { toques.current = []; setBatidas(0); setFase('batendo'); };
  const esperar = () => { setFase('espera'); depois(ESPERA_MS, puxar); };

  const comecar = () => {
    limpar();
    if (!ouvir) return puxar();
    const dura = tocar(bpm, pulsos);
    if (dura === null) return setSemSom(true);
    setFase('ouvindo');
    depois(dura, () => {
      if (noMeio === null) return esperar();
      setFase('meio');
      depois(ENTRE_MS, () => depois(tocar(noMeio, 4) ?? 0, esperar));
    });
  };

  const bater = useCallback(() => {
    if (toques.current.length >= TOQUES_PARA_PUXAR) return;
    toques.current.push(performance.now());
    setBatidas(toques.current.length);
    if (toques.current.length < TOQUES_PARA_PUXAR) return;
    const p = avaliarPuxada(bpm, toques.current);
    setPuxada(p);
    setFase('feito');
    aoConferir(p);
  }, [bpm, aoConferir]);

  const titulo = tr('{0} de {1}: {2}', etapa + 1, total, nomeParaPuxar(musica));
  if (fase === 'pronto') {
    return (
      <Cartao titulo={titulo}>
        <Texto>{ouvir ? tr('Ouça o andamento. Depois do silêncio, comece você.') : musica.titulo ? tr('Cante o começo por dentro e puxe no andamento dela.') : tr('Pense numa música perto deste andamento e puxe.')}</Texto>
        <Botao titulo={ouvir ? tr('Ouvir o andamento') : tr('Puxar agora')} onPress={comecar} />
        {semSom && <Aviso>{tr('Este aparelho não toca o andamento aqui. Abra o app no navegador ou faça o nível difícil, que não precisa de som.')}</Aviso>}
      </Cartao>
    );
  }
  if (fase === 'batendo') {
    return (
      <Cartao titulo={titulo}>
        <AreaDeBater sinal={String(TOQUES_PARA_PUXAR - batidas)} texto={batidas ? tr('Continue, sem parar') : tr('Sua vez: puxe!')} aoBater={bater} />
        <Texto suave>{tr('Toque aqui ou na barra de espaço, uma vez por tempo.')}</Texto>
        <Botao secundario titulo={tr('Começar as batidas de novo')} onPress={puxar} />
      </Cartao>
    );
  }
  if (fase === 'feito' && puxada) {
    return (
      <Cartao titulo={titulo}>
        {/* No lugar de onde a pessoa batia, para uma batida a mais não apertar botão nenhum. */}
        <AreaDeBater sinal={String(puxada.comparado)} texto={tr('BPM. O certo é {0}.', bpm)} />
        <Texto>{puxada.retorno}</Texto>
        <Fila>
          <Acao titulo={tr('Ouvir o certo')} aoTocar={() => { if (tocar(bpm, pulsos) === null) setSemSom(true); }} />
          <Acao titulo={tr('Ouvir como eu puxei')} aoTocar={() => { if (tocar(puxada.comparado, pulsos) === null) setSemSom(true); }} />
        </Fila>
        {semSom && <Aviso>{tr('Este aparelho não toca o andamento aqui.')}</Aviso>}
        <Botao titulo={etapa + 1 === total ? tr('Ver resultado') : tr('Próxima música')} onPress={() => { limpar(); aoAvancar(); }} />
      </Cartao>
    );
  }
  const { sinal, texto } = DIZ[fase as keyof typeof DIZ];
  return (
    <Cartao titulo={titulo}>
      <AreaDeBater sinal={sinal} texto={texto} />
      <Botao secundario titulo={tr('Parar')} onPress={() => { limpar(); setFase('pronto'); }} />
    </Cartao>
  );
}
