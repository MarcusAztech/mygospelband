import { tr } from '@/lib/idioma';
import type { NivelOuvido, PerguntaTom } from '@mgb/contratos';

/** Textos do treino de mudar de tom, sem tela. */

export function distancia(semitons: number): string {
  const n = Math.abs(semitons);
  const inteiros = Math.floor(n / 2);
  const tons = inteiros === 0 ? tr('meio tom') : `${inteiros} ${inteiros === 1 ? tr('tom') : tr('tons')}${n % 2 ? tr(' e meio') : ''}`;
  return `${semitons < 0 ? 'desce' : 'sobe'} ${tons}`;
}

export function enunciado({ tipo, de, para, semitons, acorde, musica }: PerguntaTom): string {
  if (tipo === 'casa') return tr('O culto é em {0} e você quer usar as formas de {1}. Em que casa vai o capotraste?', para, de);
  if (tipo === 'soar') return tr('Capotraste na casa {0}. Você faz a forma de {1}. Que acorde soa?', semitons, acorde);
  return musica ? tr('"{0}" está em {1}. Se o culto pedir em {2}, no lugar de {3} você toca:', musica, de, para, acorde) : tr('A cifra está em {0} e o culto é em {1}. No lugar de {2}, você toca:', de, para, acorde);
}

export function explicar({ tipo, de, para, semitons, acorde, certa }: PerguntaTom): string {
  const anda = distancia(semitons);
  if (tipo === 'casa') return tr('De {0} para {1} {2}, meio tom por casa: {3}.', de, para, anda, certa);
  if (tipo === 'soar') return tr('Cada casa sobe meio tom. Na casa {0} {1}: {2} soa {3}.', semitons, anda, acorde, certa);
  return tr('De {0} para {1} {2}. Todos os acordes andam igual: {3} vira {4}.', de, para, anda, acorde, certa);
}

export const NIVEIS_TOM: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('Um tom para cima ou para baixo, com os acordes mais usados.') },
  2: { nome: tr('Normal'), explica: tr('Até um tom e meio, com Fá e Si bemol.') },
  3: { nome: tr('Difícil'), explica: tr('Tons menores, sétimas e baixo trocado, até dois tons e meio.') },
};

export interface AcordeParaVer { rotulo: string; acorde: string }

/** Depois da resposta, os dois acordes da pergunta para ver no instrumento. `abre` é o que a mão faz. */
export function acordesParaVer({ tipo, de, para, acorde, certa }: PerguntaTom): { abre: 0 | 1; acordes: [AcordeParaVer, AcordeParaVer] } {
  if (tipo === 'mudar' && acorde) return { abre: 1, acordes: [{ rotulo: tr('Em {0}: {1}', de, acorde), acorde }, { rotulo: tr('Em {0}: {1}', para, certa), acorde: certa }] };
  const [forma, soa] = tipo === 'soar' && acorde ? [acorde, certa] : [de, para];
  return { abre: 0, acordes: [{ rotulo: `A forma: ${forma}`, acorde: forma }, { rotulo: tr('O que soa: {0}', soa), acorde: soa }] };
}
