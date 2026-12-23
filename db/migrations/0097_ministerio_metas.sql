CREATE TABLE "ministerio_metas" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"ministerio_id" uuid NOT NULL,
	"titulo" text NOT NULL,
	"total" integer DEFAULT 1 NOT NULL,
	"feitos" integer DEFAULT 0 NOT NULL,
	"prazo" date,
	"criado_por" uuid,
	"concluida_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ministerio_metas" ADD CONSTRAINT "ministerio_metas_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_metas" ADD CONSTRAINT "ministerio_metas_ministerio_id_ministerios_id_fk" FOREIGN KEY ("ministerio_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_metas" ADD CONSTRAINT "ministerio_metas_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ministerio_metas_igreja_id_idx" ON "ministerio_metas" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "ministerio_metas_ministerio_id_idx" ON "ministerio_metas" USING btree ("ministerio_id");--> statement-breakpoint
CREATE INDEX "ministerio_metas_criado_por_idx" ON "ministerio_metas" USING btree ("criado_por");--> statement-breakpoint
-- Escrito à mão: quem é do ministério (ou da liderança) lê; só a liderança da igreja ou do ministério cria, muda e apaga.
ALTER TABLE ministerio_metas ADD CONSTRAINT ministerio_metas_numeros CHECK (total BETWEEN 1 AND 1000 AND feitos BETWEEN 0 AND total);
--> statement-breakpoint
ALTER TABLE ministerio_metas ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_metas ON ministerio_metas FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND (mgb_na_conversa(ministerio_id) OR mgb_lidera_ministerio(ministerio_id)));
--> statement-breakpoint
CREATE POLICY criar_meta ON ministerio_metas FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual()
    AND EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = ministerio_id AND mi.igreja_id = mgb_igreja_atual())
    AND mgb_lidera_ministerio(ministerio_id));
--> statement-breakpoint
CREATE POLICY mudar_meta ON ministerio_metas FOR UPDATE
  USING (igreja_id = mgb_igreja_atual() AND mgb_lidera_ministerio(ministerio_id))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND mgb_lidera_ministerio(ministerio_id));
--> statement-breakpoint
CREATE POLICY apagar_meta ON ministerio_metas FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND mgb_lidera_ministerio(ministerio_id));
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON ministerio_metas TO mgb_app;
--> statement-breakpoint
GRANT UPDATE (titulo, total, feitos, prazo, concluida_em, alterado_em) ON ministerio_metas TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON ministerio_metas FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
