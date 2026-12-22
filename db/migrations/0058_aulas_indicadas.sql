CREATE TABLE "aulas_indicadas" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"membro_id" uuid NOT NULL,
	"indicada_por" uuid,
	"aula_id" text NOT NULL,
	"recado" text,
	"feita_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "aulas_indicadas" ADD CONSTRAINT "aulas_indicadas_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aulas_indicadas" ADD CONSTRAINT "aulas_indicadas_membro_id_membros_id_fk" FOREIGN KEY ("membro_id") REFERENCES "public"."membros"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aulas_indicadas" ADD CONSTRAINT "aulas_indicadas_indicada_por_usuarios_id_fk" FOREIGN KEY ("indicada_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "aulas_indicadas_uma_aberta" ON "aulas_indicadas" USING btree ("membro_id","aula_id") WHERE "aulas_indicadas"."feita_em" is null;--> statement-breakpoint
CREATE INDEX "aulas_indicadas_igreja_id_idx" ON "aulas_indicadas" USING btree ("igreja_id");
--> statement-breakpoint
-- Escrito à mão: a liderança indica e retira; quem recebeu só lê a sua. Marcar como feita passa pela função abaixo.
ALTER TABLE aulas_indicadas ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_a_minha ON aulas_indicadas FOR SELECT USING (igreja_id = mgb_igreja_atual() AND EXISTS (
  SELECT 1 FROM membros m WHERE m.id = membro_id AND m.usuario_id = mgb_usuario_atual()));
--> statement-breakpoint
CREATE POLICY lideranca_escreve ON aulas_indicadas FOR ALL
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = aulas_indicadas.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = aulas_indicadas.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin'))
    AND EXISTS (SELECT 1 FROM membros a WHERE a.id = membro_id AND a.igreja_id = mgb_igreja_atual()));
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON aulas_indicadas TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON aulas_indicadas FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- A pessoa passou na aula: fecha as indicações dela, em qualquer igreja. Só mexe nas da própria conta.
CREATE FUNCTION mgb_aula_indicada_feita(p_aula text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  UPDATE aulas_indicadas i SET feita_em = now() FROM membros m
  WHERE m.id = i.membro_id AND m.usuario_id = mgb_usuario_atual() AND i.aula_id = p_aula AND i.feita_em IS NULL;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_aula_indicada_feita(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_aula_indicada_feita(text) TO mgb_app;
