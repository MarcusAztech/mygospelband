export interface Config {
  porta: number;
  databaseUrlApp: string;
  segredoLogin: string;
  origensPermitidas: string[];
  producao: boolean;
  emailSmtpUrl: string | null;
  emailRemetente: string;
  emailHostingerToken: string | null;
  emailHostingerCaixa: string | null;
  pastaWeb: string | null;
  /** Endereço público do app, usado nos links dos e-mails de aviso. */
  urlPublica: string;
  /** AVISOS=0 desliga o envio dos avisos da escala. */
  avisos: boolean;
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
    producao: env.NODE_ENV === 'production',
    emailSmtpUrl: env.EMAIL_SMTP_URL || null,
    emailRemetente: env.EMAIL_REMETENTE ?? 'MyGospelBand <nao-responda@localhost>',
    emailHostingerToken: env.EMAIL_HOSTINGER_TOKEN || null,
    emailHostingerCaixa: env.EMAIL_HOSTINGER_CAIXA || null,
    pastaWeb: env.PASTA_WEB || null,
    urlPublica: env.URL_PUBLICA || 'https://mygospelband.aztech.dev.br',
    avisos: env.AVISOS !== '0',
    origensPermitidas: (env.ORIGENS_PERMITIDAS ?? 'http://localhost:8081').split(',').map((s) => s.trim()),
  };
}

export const VERSAO = '0.1.0';
