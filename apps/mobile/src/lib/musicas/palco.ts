import { lerLetra, transporAcorde, type ItemRepertorio, type Letra, type LinhaLetra } from '@mgb/contratos';
import { semitons } from '../tom';
import { acharTela, fileirasDoCulto, telasDoCulto, type TelaTelao } from './telao';

type Verso = Extract<LinhaLetra, { tipo: 'verso' }>;
export interface TelaDoPalco {
  item: ItemRepertorio | null;
  /** As linhas de agora com os acordes no tom do culto. Nulo em aviso, título ou letra que mudou no caminho. */
  versos: Verso['palavras'][] | null;
  /** O que o telão mostra a seguir na mesma música. */
  depois: { parte: string | null; linhas: string[] } | null;
  proxima: ItemRepertorio | null;
}

/** O que a banda precisa ver no monitor do palco, a partir do que está no ar no telão. */
export function telaDoPalco(repertorio: ItemRepertorio[], letras: Letra[], noAr: TelaTelao | null): TelaDoPalco {
  const n = repertorio.findIndex((r) => r.ordem === noAr?.musica);
  const item = repertorio[n];
  if (!noAr || !item) return { item: null, versos: null, depois: null, proxima: null };
  const telas = telasDoCulto(repertorio, letras);
  const lugar = acharTela(telas, noAr);
  const atual = telas[lugar];
  const seguinte = telas[lugar + 1];
  const letra = letras.find((l) => l.versaoId === item.versao?.id && l.conteudo);
  const mesma = !!atual && !atual.abertura && atual.linhas.join('\n') === noAr.linhas.join('\n');
  let versos: TelaDoPalco['versos'] = null;
  if (letra && mesma) {
    const folha = lerLetra(letra.conteudo!);
    // Sem saber o tom da cifra, os acordes ficam como foram escritos, igual à folha do músico.
    const mover = semitons(letra.tom, item.tom);
    versos = fileirasDoCulto(repertorio, letras)[lugar]!.flatMap((f) => {
      const l = folha[f];
      return l?.tipo === 'verso' ? [l.palavras.map((p) => p.map((t) => ({ ...t, acorde: t.acorde && transporAcorde(t.acorde, mover ?? 0, mover === null ? letra.tom : item.tom) })))] : [];
    });
  }
  return {
    item, versos,
    depois: seguinte?.musica === item.ordem ? { parte: seguinte.parte, linhas: seguinte.linhas } : null,
    proxima: repertorio[n + 1] ?? null,
  };
}

const MENOR_LETRA = 20;

/** A maior letra que cabe, contando a linha dos acordes e o nome da parte. No celular, a linha comprida quebra em vez de sumir. */
export function tamanhoNoPalco(linhas: string[], largura: number, altura: number, acordes: boolean): number {
  const maior = Math.max(1, ...linhas.map((l) => l.length));
  const pelaLargura = (largura * 0.95) / (maior * 0.56);
  const pelaAltura = altura / (Math.max(1, linhas.length) * (acordes ? 2.25 : 1.3) + 0.7);
  return Math.round(Math.max(MENOR_LETRA, Math.min(pelaLargura, pelaAltura, altura * 0.2)));
}
