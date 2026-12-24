import { CULTOS } from './cultos';
import { PRINCIPAL } from './principal';

/** Um arquivo por parte do app, para as traduções não virarem um arquivão. */
export const DICIONARIO: Record<string, [string, string]> = { ...PRINCIPAL, ...CULTOS };
