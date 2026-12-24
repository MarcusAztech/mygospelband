import { GERAL } from './geral';
import { ESCOLA } from './escola';
import { CULTOS } from './cultos';
import { MINISTERIO } from './ministerio';
import { MUSICAS } from './musicas';
import { PRINCIPAL } from './principal';
import { PRONTAS } from './prontas';

/** Um arquivo por parte do app, para as traduções não virarem um arquivão. */
export const DICIONARIO: Record<string, [string, string]> = { ...PRONTAS, ...PRINCIPAL, ...CULTOS, ...MUSICAS, ...MINISTERIO, ...ESCOLA, ...GERAL };
