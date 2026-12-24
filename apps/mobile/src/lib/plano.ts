import { tr } from '@/lib/idioma';
import type { Assinatura } from '@mgb/contratos';

const dia = (iso: string) => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(new Date(iso));

/** A situação da assinatura em etiqueta e frase, para a tela do plano. */
export function situacaoEmFrase(a: Assinatura): { rotulo: string; tom: 'marca' | 'ambar' | 'alerta' | 'neutro'; frase: string } {
  const quando = a.proximaCobranca ? dia(a.proximaCobranca) : null;
  if (a.situacao === 'encerrada') return { rotulo: tr('Encerrada'), tom: 'neutro', frase: tr('A assinatura terminou. Para voltar, escolha um plano abaixo.') };
  if (a.situacao === 'processando') return { rotulo: tr('Confirmando'), tom: 'ambar', frase: tr('O pagamento ainda está sendo confirmado. Boleto pode levar até 3 dias úteis.') };
  if (a.situacao === 'atrasada') return { rotulo: tr('Pagamento atrasado'), tom: 'alerta', frase: tr('O último pagamento não passou. Confira a forma de pagamento para não perder o plano.') };
  if (a.cancelaNoFim) return { rotulo: tr('Cancelada'), tom: 'ambar', frase: quando ? tr('Vale até {0}. Depois disso, nada mais é cobrado.', quando) : tr('Vale até o fim do período já pago.') };
  return { rotulo: tr('Ativa'), tom: 'marca', frase: quando ? tr('Renova em {0}. Quem assinou recebe um e-mail até 7 dias antes.', quando) : tr('Renova todo mês.') };
}

/** Só dá para começar outra assinatura quando não há uma valendo. */
export const podeAssinar = (a: Assinatura | null) => !a || a.situacao === 'encerrada';
