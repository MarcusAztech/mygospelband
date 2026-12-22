import { existsSync } from 'node:fs';
import { criarApp } from './app.js';
import { lerConfig } from './config.js';
import { EnviadorConsole, EnviadorHostingerMail, EnviadorSmtp, type EnviadorEmail } from './auth/email.js';
import { criarBanco } from './db/cliente.js';
import { CobrancaStripe } from './servicos/cobranca-stripe.js';
import { ProfessorClaude } from './servicos/professor-ia.js';

const config = lerConfig();
// Em produção, o código de login só pode sair por e-mail de verdade.
const hostinger = config.emailHostingerToken && config.emailHostingerCaixa;
if (config.producao && !config.emailSmtpUrl && !hostinger) {
  throw new Error('Em produção, defina EMAIL_HOSTINGER_TOKEN e EMAIL_HOSTINGER_CAIXA, ou EMAIL_SMTP_URL e EMAIL_REMETENTE.');
}
const enviador: EnviadorEmail = hostinger
  ? new EnviadorHostingerMail(config.emailHostingerToken!, config.emailHostingerCaixa!)
  : config.emailSmtpUrl
    ? new EnviadorSmtp(config.emailSmtpUrl, config.emailRemetente)
    : new EnviadorConsole();

const { banco, pool } = criarBanco(config.databaseUrlApp);
const app = await criarApp({
  banco,
  segredoLogin: config.segredoLogin,
  enviador,
  confiarNoProxy: config.producao,
  origensPermitidas: config.origensPermitidas,
  pastaWeb: config.pastaWeb && existsSync(config.pastaWeb) ? config.pastaWeb : undefined,
  log: true,
  urlPublica: config.urlPublica,
  responsavel: config.responsavel,
  contaDeRevisao: config.contaDeRevisao ?? undefined,
  avisos: config.avisos ? {} : undefined,
  professor: config.professor ? { ...config.professor, ia: new ProfessorClaude(config.professor.chave) } : undefined,
  cobranca: config.cobranca ? new CobrancaStripe(config.cobranca) : undefined,
});

const encerrar = async () => {
  await app.close();
  await pool.end();
  process.exit(0);
};
process.on('SIGINT', encerrar);
process.on('SIGTERM', encerrar);

await app.listen({ port: config.porta, host: '0.0.0.0' });
