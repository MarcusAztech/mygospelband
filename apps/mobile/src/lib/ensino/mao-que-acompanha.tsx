import { tr } from '@/lib/idioma';
import type { DedoDaMaoDireita } from '@mgb/contratos';
import type { Forma } from '../musicas/acorde';
import { NoViolao } from '../musicas/ver-acorde';
import { Texto } from '../componentes';
import type { Vez } from './acompanhamento';
import { dedosNaTroca } from './dedos-na-troca';
import { batidaDaVez } from './em-3d/batida-na-mao';
import { cordasDaMao } from './em-3d/dedilha';
import { golpeNoBraco } from './golpe-no-braco';
import type { CompassoDaBanda } from './improviso';

/** O acorde da vez no braço, com a corda que soa, e, com a banda parada, o que cada dedo faz para chegar ao próximo: tocando não dá tempo de ler. `vez` é nula com a banda parada ou contando. */
export function MaoQueAcompanha({ instrumento, acordes, atual, notas, toques, compasso, vez, aoTocar, nome }: {
  instrumento: 'violao' | 'guitarra'; acordes: { nome: string; forma: Forma | null }[]; atual: number;
  notas: number[]; toques: { tempo: number; notas: number[]; dedo?: DedoDaMaoDireita; sentido?: 'baixo' | 'cima' }[]; compasso: CompassoDaBanda; vez: Vez | null; aoTocar: (nota: number) => void; nome: (nota: number) => string;
}) {
  const forma = acordes[atual]!.forma!;
  const golpe = vez && golpeNoBraco(forma, notas, toques, compasso, vez.passo);
  const qual = golpe ? golpe.qual : null;
  // No dedilhado cada toque diz o dedo; o resto é batida, com a palheta.
  const outraMao = toques.length > 0 && toques.every((t) => t.dedo)
    ? { jeito: 'dedilha' as const, cordas: cordasDaMao(forma), vez: qual === null ? null : toques[qual]!.dedo! }
    : batidaDaVez(forma, notas, toques, qual);
  const depois = acordes[(atual + 1) % acordes.length]!;
  const mudou = !!depois.forma && depois.forma.join() !== forma.join();
  const troca = mudou ? dedosNaTroca(forma, depois.forma!) : null;
  return (
    <>
      <NoViolao instrumento={instrumento} forma={forma} aoTocar={aoTocar} nome={nome} soou={golpe ? `${vez.compasso} ${atual} ${golpe.qual}` : ''} soando={golpe?.soando}
        outraMao={outraMao} />
      {!vez && troca && <Texto>{tr('Para ir a {0}: {1}{2}', depois.nome, troca.frase[0]!.toLowerCase(), troca.frase.slice(1))}</Texto>}
    </>
  );
}
