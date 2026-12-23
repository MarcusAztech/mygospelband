import type { NivelOuvido, PerguntaTom } from '@mgb/contratos';

/** Textos do treino de mudar de tom, sem tela. */

export function distancia(semitons: number): string {
  const n = Math.abs(semitons);
  const inteiros = Math.floor(n / 2);
  const tons = inteiros === 0 ? 'meio tom' : `${inteiros} ${inteiros === 1 ? 'tom' : 'tons'}${n % 2 ? ' e meio' : ''}`;
  return `${semitons < 0 ? 'desce' : 'sobe'} ${tons}`;
}

export function enunciado({ tipo, de, para, semitons, acorde, musica }: PerguntaTom): string {
  if (tipo === 'casa') return `O culto é em ${para} e você quer usar as formas de ${de}. Em que casa vai o capotraste?`;
  if (tipo === 'soar') return `Capotraste na casa ${semitons}. Você faz a forma de ${acorde}. Que acorde soa?`;
  return musica ? `"${musica}" está em ${de}. Se o culto pedir em ${para}, no lugar de ${acorde} você toca:` : `A cifra está em ${de} e o culto é em ${para}. No lugar de ${acorde}, você toca:`;
}

export function explicar({ tipo, de, para, semitons, acorde, certa }: PerguntaTom): string {
  const anda = distancia(semitons);
  if (tipo === 'casa') return `De ${de} para ${para} ${anda}, meio tom por casa: ${certa}.`;
  if (tipo === 'soar') return `Cada casa sobe meio tom. Na casa ${semitons} ${anda}: ${acorde} soa ${certa}.`;
  return `De ${de} para ${para} ${anda}. Todos os acordes andam igual: ${acorde} vira ${certa}.`;
}

export const NIVEIS_TOM: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: 'Fácil', explica: 'Um tom para cima ou para baixo, com os acordes mais usados.' },
  2: { nome: 'Normal', explica: 'Até um tom e meio, com Fá e Si bemol.' },
  3: { nome: 'Difícil', explica: 'Tons menores, sétimas e baixo trocado, até dois tons e meio.' },
};

export interface AcordeParaVer { rotulo: string; acorde: string }

/** Depois da resposta, os dois acordes da pergunta para ver no instrumento. `abre` é o que a mão faz. */
export function acordesParaVer({ tipo, de, para, acorde, certa }: PerguntaTom): { abre: 0 | 1; acordes: [AcordeParaVer, AcordeParaVer] } {
  if (tipo === 'mudar' && acorde) return { abre: 1, acordes: [{ rotulo: `Em ${de}: ${acorde}`, acorde }, { rotulo: `Em ${para}: ${certa}`, acorde: certa }] };
  const [forma, soa] = tipo === 'soar' && acorde ? [acorde, certa] : [de, para];
  return { abre: 0, acordes: [{ rotulo: `A forma: ${forma}`, acorde: forma }, { rotulo: `O que soa: ${soa}`, acorde: soa }] };
}
