ALTER TABLE "metas_pratica" ADD COLUMN "lembrete_hora" integer;--> statement-breakpoint
ALTER TABLE "metas_pratica" ADD COLUMN "lembrado_em" date;--> statement-breakpoint
ALTER TABLE "metas_pratica" ADD CONSTRAINT "metas_pratica_lembrete_hora" CHECK ("metas_pratica"."lembrete_hora" between 6 and 22);--> statement-breakpoint
-- Escrito à mão. Reserva o lembrete de quem escolheu esta hora (ou a anterior, se a API esteve fora do ar), tem aparelho
-- ligado, ainda não foi lembrado hoje e não bateu a meta. Os horários são de São Paulo.
CREATE FUNCTION mgb_lembretes_reservar(p_dia date, p_hora integer, p_limite integer)
RETURNS TABLE (usuario_id uuid)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  UPDATE metas_pratica m SET lembrado_em = p_dia
   WHERE m.usuario_id IN (
     SELECT x.usuario_id FROM metas_pratica x
      WHERE x.lembrete_hora BETWEEN p_hora - 1 AND p_hora
        AND x.lembrado_em IS DISTINCT FROM p_dia
        AND EXISTS (SELECT 1 FROM inscricoes_push i WHERE i.usuario_id = x.usuario_id)
        AND (SELECT coalesce(sum(p.minutos), 0) FROM praticas p WHERE p.usuario_id = x.usuario_id AND p.dia = p_dia) < x.minutos
      ORDER BY x.usuario_id LIMIT p_limite FOR UPDATE SKIP LOCKED)
  RETURNING m.usuario_id;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_lembretes_reservar(date, integer, integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_lembretes_reservar(date, integer, integer) TO mgb_app;
