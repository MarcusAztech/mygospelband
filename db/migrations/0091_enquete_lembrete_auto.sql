ALTER TABLE "conversa_enquetes" ADD COLUMN "lembrete_auto_em" timestamp with time zone;--> statement-breakpoint
-- Escrito à mão: mudar o prazo (quem fez a enquete ou a liderança) zera o lembrete automático, para lembrar de novo perto do novo prazo.
GRANT UPDATE (lembrete_auto_em) ON conversa_enquetes TO mgb_app;--> statement-breakpoint
-- A rodada de avisos reserva as enquetes que fecham nas próximas 12 horas (abertas há pelo menos 6) e ainda não foram lembradas.
CREATE FUNCTION mgb_enquetes_a_lembrar(p_limite integer)
RETURNS TABLE (mensagem_id uuid, igreja_id uuid, ministerio_id uuid, autor_id uuid, texto text)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  UPDATE conversa_enquetes e SET lembrete_auto_em = now()
  FROM conversa_mensagens c
  WHERE c.id = e.mensagem_id AND e.mensagem_id IN (
    SELECT x.mensagem_id FROM conversa_enquetes x JOIN conversa_mensagens y ON y.id = x.mensagem_id
    WHERE x.lembrete_auto_em IS NULL AND x.encerrada_em IS NULL AND x.encerra_em > now() AND x.encerra_em <= now() + interval '12 hours'
      AND y.apagada_em IS NULL AND y.criado_em <= now() - interval '6 hours'
    ORDER BY x.encerra_em LIMIT p_limite FOR UPDATE OF x SKIP LOCKED)
  RETURNING e.mensagem_id, c.igreja_id, c.ministerio_id, c.autor_id, c.texto
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_enquetes_a_lembrar(integer) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_enquetes_a_lembrar(integer) TO mgb_app;
