import { describe, expect, it } from 'vitest';
import { EnviadorHostingerMail } from '../src/auth/email.js';

describe('EnviadorHostingerMail', () => {
  it('manda o código pela API da Hostinger com o token da caixa', async () => {
    const chamadas: { url: string; init: RequestInit }[] = [];
    const falso = (async (url: string, init: RequestInit) => {
      chamadas.push({ url, init });
      return new Response('{}', { status: 200 });
    }) as unknown as typeof fetch;
    await new EnviadorHostingerMail('tok', 'AC123', falso).enviarCodigo('ana@exemplo.com', '123456');
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0]!.url).toBe('https://api.mail.hostinger.com/api/v1/mailboxes/AC123/send');
    expect((chamadas[0]!.init.headers as Record<string, string>).authorization).toBe('Bearer tok');
    const corpo = JSON.parse(chamadas[0]!.init.body as string);
    expect(corpo.to).toEqual(['ana@exemplo.com']);
    expect(corpo.subject).toContain('123456');
    expect(corpo.text).toContain('10 minutos');
  });

  it('falha (e o pedido de código dá erro) se a Hostinger recusar', async () => {
    const falso = (async () => new Response('token inválido', { status: 401 })) as unknown as typeof fetch;
    await expect(new EnviadorHostingerMail('x', 'AC1', falso).enviarCodigo('a@b.com', '1'))
      .rejects.toThrow('401');
  });
});
