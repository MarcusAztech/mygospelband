CREATE TABLE "lixeira_ministerios" (
	"id" uuid PRIMARY KEY NOT NULL,
	"igreja_id" uuid NOT NULL,
	"apagado_por" uuid,
	"apagado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"dados" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lixeira_ministerios" ADD CONSTRAINT "lixeira_ministerios_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lixeira_ministerios" ADD CONSTRAINT "lixeira_ministerios_apagado_por_usuarios_id_fk" FOREIGN KEY ("apagado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lixeira_ministerios_igreja_id_idx" ON "lixeira_ministerios" USING btree ("igreja_id");--> statement-breakpoint
-- Só a liderança da igreja vê e mexe na lixeira de ministérios (tem conversa e contato de convidado).
ALTER TABLE lixeira_ministerios ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lideranca ON lixeira_ministerios FOR ALL
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = lixeira_ministerios.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = lixeira_ministerios.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON lixeira_ministerios TO mgb_app;
--> statement-breakpoint
-- A conversa e os pedidos têm RLS de "só o próprio autor escreve": ao restaurar um ministério, a liderança
-- devolve as linhas guardadas por esta função, que confere o papel e força igreja e ministério.
CREATE OR REPLACE FUNCTION mgb_lixeira_devolver_conversa(p_ministerio uuid, p_mensagens jsonb, p_pedidos jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_igreja uuid := mgb_igreja_atual();
  v_n integer;
BEGIN
  IF v_igreja IS NULL OR NOT EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = v_igreja AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')) THEN
    RAISE EXCEPTION 'sem permissão' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM ministerios WHERE id = p_ministerio AND igreja_id = v_igreja) THEN
    RAISE EXCEPTION 'ministério não encontrado' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO conversa_mensagens (id, igreja_id, ministerio_id, autor_id, texto, apagada_em, criado_em, alterado_em)
  SELECT r.id, v_igreja, p_ministerio, (SELECT u.id FROM usuarios u WHERE u.id = r.autor_id), r.texto, r.apagada_em, r.criado_em, r.alterado_em
  FROM jsonb_populate_recordset(NULL::conversa_mensagens, coalesce(p_mensagens, '[]')) r
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  INSERT INTO pedidos_ministerio (id, igreja_id, ministerio_id, membro_id, instrumentos, recado, estado, decidido_por, decidido_em, criado_em, alterado_em)
  SELECT r.id, v_igreja, p_ministerio, r.membro_id, r.instrumentos, r.recado, r.estado,
    (SELECT u.id FROM usuarios u WHERE u.id = r.decidido_por), r.decidido_em, r.criado_em, r.alterado_em
  FROM jsonb_populate_recordset(NULL::pedidos_ministerio, coalesce(p_pedidos, '[]')) r
  WHERE EXISTS (SELECT 1 FROM membros m WHERE m.id = r.membro_id AND m.igreja_id = v_igreja)
  ON CONFLICT DO NOTHING;
  RETURN v_n;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_lixeira_devolver_conversa(uuid, jsonb, jsonb) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_lixeira_devolver_conversa(uuid, jsonb, jsonb) TO mgb_app;
