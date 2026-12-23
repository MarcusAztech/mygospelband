ALTER TABLE "recados" ADD COLUMN "publicar_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "recados" ADD COLUMN "aviso_pendente" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "recados" ADD COLUMN "aviso_email" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Escrito à mão: recado agendado só aparece para a igreja na hora marcada (a liderança vê antes pela política lideranca_escreve).
DROP POLICY ler_da_igreja ON recados;--> statement-breakpoint
CREATE POLICY ler_da_igreja ON recados FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND (publicar_em IS NULL OR publicar_em <= now()));--> statement-breakpoint
-- A rodada de avisos pega os agendados que chegaram na hora e ainda não avisaram (marca como avisados na mesma hora).
CREATE FUNCTION mgb_recados_a_publicar(p_limite integer)
RETURNS TABLE (recado_id uuid, igreja_id uuid, autor_id uuid, aviso_email boolean)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  UPDATE recados r SET aviso_pendente = false
  WHERE r.id IN (SELECT x.id FROM recados x WHERE x.aviso_pendente AND x.publicar_em <= now() ORDER BY x.publicar_em LIMIT p_limite FOR UPDATE SKIP LOCKED)
  RETURNING r.id, r.igreja_id, r.autor_id, r.aviso_email
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_recados_a_publicar(integer) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_recados_a_publicar(integer) TO mgb_app;
