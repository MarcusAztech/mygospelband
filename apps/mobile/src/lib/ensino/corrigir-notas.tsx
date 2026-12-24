import { tr } from '@/lib/idioma';
import { useState } from 'react';
import { Texto } from '../componentes';
import { Acao, Fila } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import type { NotaDoSolo } from './solo-no-instrumento';
import { tocarNota } from './som';

export interface CorrecaoDeNotas {
  /** `semitons` a partir de como a nota está agora: zero confirma, nulo tira. */
  mudar: (em: number, semitons: number | null) => void;
  /** Nulo quando não há o que desfazer. */
  desfazer: (() => void) | null;
}

const PASSOS = [[1, tr('Meio tom acima')], [-1, tr('Meio tom abaixo')], [12, tr('Oitava acima')], [-12, tr('Oitava abaixo')]] as const;

/** As notas de uma frase, uma a uma, para a pessoa acertar de ouvido o que o app ouviu errado. */
export function CorrigirNotas({ notas, duvidas, nome, correcao, aoFechar }: {
  notas: NotaDoSolo[]; duvidas: number[]; nome: (nota: number) => string; correcao: CorrecaoDeNotas; aoFechar: () => void;
}) {
  const [em, setEm] = useState<number | null>(null);
  const nota = notas.find((n) => n.em === em);
  const duvida = (n: NotaDoSolo) => duvidas.includes(n.nota) && (n.certeza ?? 1) < 0.5;
  const mudar = (semitons: number | null) => {
    if (!nota) return;
    if (semitons !== null) tocarNota(nota.nota + semitons, 0.8);
    correcao.mudar(nota.em, semitons);
  };
  return (
    <>
      <Texto suave>{tr('Toque na nota errada. Com interrogação, as que o app não garante.')}</Texto>
      <Pilulas valor={nota ? String(nota.em) : null} aoEscolher={(v) => { setEm(Number(v)); tocarNota(notas.find((n) => n.em === Number(v))!.nota, 0.8); }}
        opcoes={notas.map((n, i) => ({ valor: String(n.em), rotulo: `${i + 1}. ${nome(n.nota)}${duvida(n) ? '?' : ''}` }))} />
      {nota && (
        <Fila>
          {PASSOS.map(([quanto, titulo]) => <Acao key={quanto} titulo={titulo} rotulo={tr('{0} nesta nota', titulo)} aoTocar={() => mudar(quanto)} />)}
          {duvida(nota) && <Acao titulo={tr('Está certa')} aoTocar={() => mudar(0)} />}
          <Acao titulo={tr('Tirar esta nota')} aoTocar={() => mudar(null)} />
        </Fila>
      )}
      <Fila><Acao titulo={tr('Pronto')} rotulo={tr('Terminar de corrigir as notas')} aoTocar={aoFechar} /></Fila>
    </>
  );
}
