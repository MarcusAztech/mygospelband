import { GERAL } from './geral';
import { ESCOLA } from './escola';
import { CULTOS } from './cultos';
import { MINISTERIO } from './ministerio';
import { MUSICAS } from './musicas';
import { PRINCIPAL } from './principal';

/** Um arquivo por parte do app, para as traduções não virarem um arquivão. */
export const DICIONARIO: Record<string, [string, string]> = { ...PRINCIPAL, ...CULTOS, ...MUSICAS, ...MINISTERIO, ...ESCOLA, ...GERAL };
