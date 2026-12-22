import { z } from 'zod';

/** Instrumentos com trilha. */
export const InstrumentoEnsino = z.enum(['teclado', 'voz', 'violao', 'guitarra', 'baixo', 'bateria']);
export type InstrumentoEnsino = z.infer<typeof InstrumentoEnsino>;
