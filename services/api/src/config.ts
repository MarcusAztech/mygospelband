export interface Config {
  porta: number;
  databaseUrlApp: string;
  segredoLogin: string;
  origensPermitidas: string[];
}

export function lerConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const databaseUrlApp = env.DATABASE_URL_APP;
  if (!databaseUrlApp) throw new Error('Defina DATABASE_URL_APP (veja .env.example).');
  const segredoLogin = env.SEGREDO_LOGIN ?? '';
  if (segredoLogin.length < 32) throw new Error('Defina SEGREDO_LOGIN com 32 caracteres ou mais (veja .env.example).');
  return {
    segredoLogin,
    porta: Number(env.PORTA ?? 3000),
    databaseUrlApp,
    origensPermitidas: (env.ORIGENS_PERMITIDAS ?? 'http://localhost:8081').split(',').map((s) => s.trim()),
  };
}

export const VERSAO = '0.1.0';
