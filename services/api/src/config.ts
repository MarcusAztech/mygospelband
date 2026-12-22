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
  /** Quem responde pelos dados pessoais e onde falar com ele: aparece na política de privacidade e nos termos. */
  responsavel: Responsavel;
  /** Conta de demonstração para quem revisa o app nas lojas: entra com um código fixo, sem e-mail. Nula fora da revisão. */
  contaDeRevisao: { email: string; codigo: string } | null;
  /** Endereço público do app, usado nos links dos e-mails de aviso. */
  urlPublica: string;
  /** AVISOS=0 desliga o envio dos avisos da escala. */
  avisos: boolean;
  /** Professor de IA. Nulo sem ANTHROPIC_API_KEY: nada é enviado nem cobrado. */
  professor: { chave: string; porDia: number; porMes: number } | null;
  /** Cobrança pelo Stripe, só em modo de teste. Nulo sem STRIPE_SECRET_KEY: nada para assinar. */
  cobranca: { chave: string; segredoAviso: string; pix: boolean } | null;
}

export interface Responsavel { nome: string | null; email: string | null }

function contaDeRevisao(env: NodeJS.ProcessEnv): Config['contaDeRevisao'] {
  if (!env.REVISAO_EMAIL && !env.REVISAO_CODIGO) return null;
  if (!env.REVISAO_EMAIL?.includes('@') || !/^\d{6}$/.test(env.REVISAO_CODIGO ?? '')) {
    throw new Error('Defina REVISAO_EMAIL e REVISAO_CODIGO (6 números) juntos, ou nenhum dos dois (veja .env.example).');
  }
  return { email: env.REVISAO_EMAIL.toLowerCase(), codigo: env.REVISAO_CODIGO! };
}

function inteiro(env: NodeJS.ProcessEnv, nome: string, padrao: number): number {
  const n = Number(env[nome] || padrao);
  if (!Number.isInteger(n) || n < 0) throw new Error(`${nome} precisa ser um número inteiro (veja .env.example).`);
  return n;
}

/** Cobrar de verdade depende de uma decisão do dono do projeto; até lá, chave real não entra nem por engano. */
function lerCobranca(env: NodeJS.ProcessEnv): Config['cobranca'] {
  const chave = env.STRIPE_SECRET_KEY;
  if (!chave) return null;
  if (!/^(sk|rk)_test_/.test(chave)) throw new Error('STRIPE_SECRET_KEY precisa ser uma chave de teste (sk_test_ ou rk_test_): a cobrança real ainda não está liberada.');
  if (!env.STRIPE_WEBHOOK_SECRET) throw new Error('Defina STRIPE_WEBHOOK_SECRET junto com STRIPE_SECRET_KEY (veja .env.example).');
  return { chave, segredoAviso: env.STRIPE_WEBHOOK_SECRET, pix: env.STRIPE_PIX === '1' };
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
    responsavel: { nome: env.RESPONSAVEL_NOME || null, email: env.CONTATO_EMAIL || null },
    contaDeRevisao: contaDeRevisao(env),
    urlPublica: env.URL_PUBLICA || 'https://mygospelband.aztech.dev.br',
    avisos: env.AVISOS !== '0',
    professor: env.ANTHROPIC_API_KEY
      ? { chave: env.ANTHROPIC_API_KEY, porDia: inteiro(env, 'PROFESSOR_POR_DIA', 10), porMes: inteiro(env, 'PROFESSOR_POR_MES', 500) }
      : null,
    cobranca: lerCobranca(env),
    origensPermitidas: (env.ORIGENS_PERMITIDAS ?? 'http://localhost:8081').split(',').map((s) => s.trim()),
  };
}

export const VERSAO = '0.1.0';
