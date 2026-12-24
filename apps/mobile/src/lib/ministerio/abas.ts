import { tr } from '@/lib/idioma';
/** Partes da página do ministério, para não virar um rolo comprido. "Cuidar" é só da liderança. */
export type AbaMinisterio = 'escalas' | 'pessoas' | 'juntos' | 'recursos' | 'cuidar';

const TODAS: { aba: AbaMinisterio; rotulo: string; soLideranca?: boolean }[] = [
  { aba: 'escalas', rotulo: '📅 Escalas' },
  { aba: 'pessoas', rotulo: tr('👥 Pessoas') },
  { aba: 'juntos', rotulo: '💬 Juntos' },
  { aba: 'recursos', rotulo: tr('🎯 Metas e coisas') },
  { aba: 'cuidar', rotulo: '🤝 Cuidar', soLideranca: true },
];

export function abasDoMinisterio(lideranca: boolean) {
  return TODAS.filter((a) => lideranca || !a.soLideranca);
}

/** A aba pedida no link (ex.: aviso de sugestão abre em "juntos"), se existir para quem abre; senão, escalas. */
export function abaInicial(pedida: string | undefined, lideranca: boolean): AbaMinisterio {
  return abasDoMinisterio(lideranca).find((a) => a.aba === pedida)?.aba ?? 'escalas';
}

/** O que pede atenção em cada aba, para mostrar um número no botão. */
export function pendenciasDasAbas(d: {
  sugestoesNaoLidas?: number; pedidosSemOracao?: number; enquetesSemVoto?: number; equipamentosComProblema?: number; comprasEsperando?: number;
}): Partial<Record<AbaMinisterio, number>> {
  const juntos = (d.sugestoesNaoLidas ?? 0) + (d.pedidosSemOracao ?? 0) + (d.enquetesSemVoto ?? 0);
  const recursos = (d.equipamentosComProblema ?? 0) + (d.comprasEsperando ?? 0);
  return { ...(juntos ? { juntos } : {}), ...(recursos ? { recursos } : {}) };
}
