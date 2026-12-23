import { z } from 'zod';

/** Até quando uma nota feita sem internet ainda conta no dia em que foi feita. */
export const DIAS_PARA_ENVIAR = 14;

/** Para a nota que ficou guardada no aparelho e chega depois. */
export const camposDoEnvio = {
  /** Criado pelo aparelho uma vez por resultado: o mesmo envio repetido não conta de novo. */
  envioId: z.uuid().optional(),
  /** Quando terminou, no relógio do aparelho. Vale até 14 dias atrás; fora disso, ou no futuro, conta a hora em que chegou. */
  feitoEm: z.iso.datetime().optional(),
};
