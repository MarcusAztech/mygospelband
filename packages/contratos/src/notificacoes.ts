import { z } from 'zod';

/**
 * Grupos de notificação no celular, para cada pessoa escolher o que quer receber.
 * O teste ("Mandar um teste") não tem grupo: sempre chega.
 */
export const CategoriaPush = z.enum(['escala', 'lideranca', 'conversa', 'estudo', 'rede']);
export type CategoriaPush = z.infer<typeof CategoriaPush>;

export const NOMES_CATEGORIA_PUSH: Record<CategoriaPush, { nome: string; exemplo: string }> = {
  escala: { nome: 'Minha escala', exemplo: 'quando entro na escala, o lembrete da véspera, trocas, vagas e tarefas' },
  lideranca: { nome: 'Liderança', exemplo: 'quem não pode ir, quem saiu, pedidos para entrar e denúncias' },
  conversa: { nome: 'Conversas e recados', exemplo: 'mensagens na conversa do ministério e recados da liderança' },
  estudo: { nome: 'Estudo', exemplo: 'lembrete de praticar e aulas indicadas' },
  rede: { nome: 'Rede de músicos', exemplo: 'convite para tocar, vaga por perto, resposta, valor proposto e mensagem do convite' },
};

const PREFIXOS: [string, CategoriaPush][] = [
  ['conversa-', 'conversa'], ['recado-', 'conversa'],
  ['recusou-', 'lideranca'], ['saiu-', 'lideranca'], ['pedido-', 'lideranca'], ['indisp-', 'lideranca'],
  ['fixa-fora-', 'lideranca'], ['disponibilidade-', 'lideranca'], ['denuncias-', 'lideranca'],
  ['aula-indicada-', 'estudo'], ['lembrete-pratica', 'estudo'], ['batida-', 'estudo'],
  ['rede-', 'rede'],
];

/** Grupo de uma notificação pela etiqueta dela. Sem etiqueta conhecida (e o teste): nulo, sempre chega. Os demais avisos de escala são "escala". */
export function categoriaDoPush(etiqueta: string | undefined): CategoriaPush | null {
  if (!etiqueta || etiqueta === 'teste') return null;
  return PREFIXOS.find(([p]) => etiqueta.startsWith(p))?.[1] ?? 'escala';
}

/** O que a pessoa não quer receber no celular. */
export const PreferenciasPush = z.object({ silenciados: z.array(CategoriaPush).max(5) });
export type PreferenciasPush = z.infer<typeof PreferenciasPush>;
