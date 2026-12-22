import { describe, expect, it } from 'vitest';
import { google, mensagemDaAgenda, webcal } from './agenda-links';

describe('links da agenda', () => {
  const url = 'https://app.teste/v1/agenda-igreja/abc-xyz.ics';
  it('troca o https por webcal e monta o link do Google', () => {
    expect(webcal(url)).toBe('webcal://app.teste/v1/agenda-igreja/abc-xyz.ics');
    expect(google(url)).toBe(`https://calendar.google.com/calendar/r?cid=${encodeURIComponent('webcal://app.teste/v1/agenda-igreja/abc-xyz.ics')}`);
  });
  it('mensagem do grupo traz os dois jeitos de assinar', () => {
    const m = mensagemDaAgenda('Igreja Cen', url);
    expect(m).toContain('Agenda da Igreja Cen');
    expect(m).toContain('webcal://app.teste');
    expect(m).toContain('calendar.google.com');
  });
});
