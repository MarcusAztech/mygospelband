CREATE TABLE "tarefas_culto" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"culto_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	"responsavel_id" uuid,
	"feita_em" timestamp with time zone,
	"feita_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tarefas_culto" ADD CONSTRAINT "tarefas_culto_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarefas_culto" ADD CONSTRAINT "tarefas_culto_culto_id_cultos_id_fk" FOREIGN KEY ("culto_id") REFERENCES "public"."cultos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarefas_culto" ADD CONSTRAINT "tarefas_culto_responsavel_id_usuarios_id_fk" FOREIGN KEY ("responsavel_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarefas_culto" ADD CONSTRAINT "tarefas_culto_feita_por_usuarios_id_fk" FOREIGN KEY ("feita_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tarefas_culto_culto_id_idx" ON "tarefas_culto" USING btree ("culto_id");--> statement-breakpoint
CREATE INDEX "tarefas_culto_igreja_id_idx" ON "tarefas_culto" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "tarefas_culto_responsavel_id_idx" ON "tarefas_culto" USING btree ("responsavel_id");--> statement-breakpoint
-- Escrito à mão: todo membro lê as tarefas; só a liderança cria, muda e apaga (também barrado no banco).
ALTER TABLE tarefas_culto ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_da_igreja ON tarefas_culto FOR SELECT USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE POLICY lideranca_escreve ON tarefas_culto FOR ALL
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = tarefas_culto.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = tarefas_culto.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin'))
    AND EXISTS (SELECT 1 FROM cultos c WHERE c.id = culto_id AND c.igreja_id = mgb_igreja_atual())
    AND (responsavel_id IS NULL OR EXISTS (SELECT 1 FROM membros m2 WHERE m2.igreja_id = tarefas_culto.igreja_id AND m2.usuario_id = responsavel_id)));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON tarefas_culto TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON tarefas_culto FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- Marcar/desmarcar como feita: o responsável, a liderança, ou quem está na escala quando a tarefa não tem responsável.
-- Devolve false quando a tarefa não existe nesta igreja ou a pessoa não pode marcar.
CREATE OR REPLACE FUNCTION mgb_tarefa_marcar(p_id uuid, p_feita boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t tarefas_culto%ROWTYPE;
  eu uuid := mgb_usuario_atual();
  pode boolean;
BEGIN
  SELECT * INTO t FROM tarefas_culto WHERE id = p_id AND igreja_id = mgb_igreja_atual();
  IF NOT FOUND OR eu IS NULL THEN RETURN false; END IF;
  pode := EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = t.igreja_id AND m.usuario_id = eu AND m.papel IN ('lider', 'admin'))
    OR coalesce(t.responsavel_id = eu, false)
    OR (t.responsavel_id IS NULL AND EXISTS (SELECT 1 FROM escalas e JOIN membros m ON m.id = e.membro_id
      WHERE e.culto_id = t.culto_id AND m.usuario_id = eu AND e.confirmacao <> 'recusado'));
  IF NOT coalesce(pode, false) THEN RETURN false; END IF;
  UPDATE tarefas_culto SET feita_em = CASE WHEN p_feita THEN now() END, feita_por = CASE WHEN p_feita THEN eu END WHERE id = p_id;
  RETURN true;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_tarefa_marcar(uuid, boolean) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_tarefa_marcar(uuid, boolean) TO mgb_app;
