import type { Culto, Letra } from '@mgb/contratos';

const DIAS = 14;

/** O próximo culto com músicas, dentro de duas semanas. Sem repertório, quem avisa é o cartão da escala. */
export function proximoComMusicas(cultos: Culto[], agora: Date): Culto | null {
  const fim = agora.getTime() + DIAS * 86_400_000;
  return cultos
    .filter((c) => c.repertorio.length > 0 && new Date(c.data).getTime() >= agora.getTime() && new Date(c.data).getTime() <= fim)
    .sort((a, b) => a.data.localeCompare(b.data))[0] ?? null;
}

export interface FaltaNaMusica {
  musicaId: string;
  titulo: string;
  texto: string;
  /** Versão e tom se escolhem no culto; a letra, na tela da música. */
  onde: 'culto' | 'musica';
}

/** O que falta em cada música do culto para a banda ensaiar e o telão mostrar a letra. */
export function faltaNoRepertorio(culto: Culto, letras: Letra[]): FaltaNaMusica[] {
  return culto.repertorio.flatMap((item) => {
    const v = item.versao;
    // Sem isso, o telão mostra a letra fora da ordem do arranjo.
    const fora = letras.find((l) => l.versaoId === v?.id)?.foraDoArranjo;
    const falta = [
      !v && 'a versão',
      !(item.tom ?? v?.tom) && 'o tom',
      !!v && !letras.some((l) => l.versaoId === v.id && l.conteudo) && 'a letra',
      !!fora?.length && `pôr no mapa da versão: ${fora.join(', ')}`,
    ].filter((x): x is string => !!x);
    if (falta.length === 0) return [];
    const texto = falta.length === 1 ? falta[0]! : `${falta.slice(0, -1).join(', ')} e ${falta.at(-1)}`;
    return [{ musicaId: item.musicaId, titulo: item.titulo, texto: `Falta ${texto}`, onde: v && (item.tom ?? v.tom) ? 'musica' as const : 'culto' as const }];
  });
}
