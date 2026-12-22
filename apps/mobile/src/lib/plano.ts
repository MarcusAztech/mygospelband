import type { Assinatura } from '@mgb/contratos';

const dia = (iso: string) => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(new Date(iso));

/** A situação da assinatura em etiqueta e frase, para a tela do plano. */
export function situacaoEmFrase(a: Assinatura): { rotulo: string; tom: 'marca' | 'ambar' | 'alerta' | 'neutro'; frase: string } {
  const quando = a.proximaCobranca ? dia(a.proximaCobranca) : null;
  if (a.situacao === 'encerrada') return { rotulo: 'Encerrada', tom: 'neutro', frase: 'A assinatura terminou. Para voltar, escolha um plano abaixo.' };
  if (a.situacao === 'processando') return { rotulo: 'Confirmando', tom: 'ambar', frase: 'O pagamento ainda está sendo confirmado. Boleto pode levar até 3 dias úteis.' };
  if (a.situacao === 'atrasada') return { rotulo: 'Pagamento atrasado', tom: 'alerta', frase: 'O último pagamento não passou. Confira a forma de pagamento para não perder o plano.' };
  if (a.cancelaNoFim) return { rotulo: 'Cancelada', tom: 'ambar', frase: quando ? `Vale até ${quando}. Depois disso, nada mais é cobrado.` : 'Vale até o fim do período já pago.' };
  return { rotulo: 'Ativa', tom: 'marca', frase: quando ? `Renova em ${quando}. Quem assinou recebe um e-mail até 7 dias antes.` : 'Renova todo mês.' };
}

/** Só dá para começar outra assinatura quando não há uma valendo. */
export const podeAssinar = (a: Assinatura | null) => !a || a.situacao === 'encerrada';
