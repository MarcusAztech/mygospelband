CREATE TABLE "ministerio_obrigados" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"ministerio_id" uuid NOT NULL,
	"de_id" uuid,
	"para_id" uuid NOT NULL,
	"culto_id" uuid,
	"texto" text NOT NULL,
	"visto_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ministerio_obrigados" ADD CONSTRAINT "ministerio_obrigados_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_obrigados" ADD CONSTRAINT "ministerio_obrigados_ministerio_id_ministerios_id_fk" FOREIGN KEY ("ministerio_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_obrigados" ADD CONSTRAINT "ministerio_obrigados_de_id_usuarios_id_fk" FOREIGN KEY ("de_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_obrigados" ADD CONSTRAINT "ministerio_obrigados_para_id_usuarios_id_fk" FOREIGN KEY ("para_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_obrigados" ADD CONSTRAINT "ministerio_obrigados_culto_id_cultos_id_fk" FOREIGN KEY ("culto_id") REFERENCES "public"."cultos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ministerio_obrigados_igreja_id_idx" ON "ministerio_obrigados" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "ministerio_obrigados_ministerio_id_idx" ON "ministerio_obrigados" USING btree ("ministerio_id");--> statement-breakpoint
CREATE INDEX "ministerio_obrigados_de_id_idx" ON "ministerio_obrigados" USING btree ("de_id");--> statement-breakpoint
CREATE INDEX "ministerio_obrigados_para_id_idx" ON "ministerio_obrigados" USING btree ("para_id");--> statement-breakpoint
CREATE INDEX "ministerio_obrigados_culto_id_idx" ON "ministerio_obrigados" USING btree ("culto_id");--> statement-breakpoint
-- Escrito à mão: quem é do ministério (ou da liderança) lê; agradece em nome próprio a outra pessoa do ministério (ou a quem o lidera);
-- só quem recebeu marca como visto; apaga quem escreveu ou a liderança.
ALTER TABLE ministerio_obrigados ADD CONSTRAINT ministerio_obrigados_texto CHECK (char_length(texto) BETWEEN 3 AND 200 AND de_id IS DISTINCT FROM para_id);
--> statement-breakpoint
ALTER TABLE ministerio_obrigados ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_obrigados ON ministerio_obrigados FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND (mgb_na_conversa(ministerio_id) OR mgb_lidera_ministerio(ministerio_id)));
--> statement-breakpoint
CREATE POLICY agradecer ON ministerio_obrigados FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND de_id = mgb_usuario_atual() AND para_id <> mgb_usuario_atual()
    AND EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = ministerio_id AND mi.igreja_id = mgb_igreja_atual())
    AND (mgb_na_conversa(ministerio_id) OR mgb_lidera_ministerio(ministerio_id))
    AND (EXISTS (SELECT 1 FROM ministerio_membros mm JOIN membros m ON m.id = mm.membro_id
           WHERE mm.ministerio_id = ministerio_obrigados.ministerio_id AND m.usuario_id = para_id)
      OR EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = ministerio_id AND mi.lider_id = para_id)));
--> statement-breakpoint
CREATE POLICY ver_obrigado ON ministerio_obrigados FOR UPDATE
  USING (igreja_id = mgb_igreja_atual() AND para_id = mgb_usuario_atual())
  WITH CHECK (igreja_id = mgb_igreja_atual() AND para_id = mgb_usuario_atual());
--> statement-breakpoint
CREATE POLICY apagar_obrigado ON ministerio_obrigados FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND (de_id = mgb_usuario_atual() OR mgb_lidera_ministerio(ministerio_id)));
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON ministerio_obrigados TO mgb_app;
--> statement-breakpoint
GRANT UPDATE (visto_em, alterado_em) ON ministerio_obrigados TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON ministerio_obrigados FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
