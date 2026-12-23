CREATE TABLE "ministerio_passos" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"ministerio_id" uuid NOT NULL,
	"titulo" text NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ministerio_passos_feitos" (
	"passo_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"igreja_id" uuid NOT NULL,
	"ministerio_id" uuid NOT NULL,
	"feito_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ministerio_passos_feitos_passo_id_usuario_id_pk" PRIMARY KEY("passo_id","usuario_id")
);
--> statement-breakpoint
ALTER TABLE "ministerio_passos" ADD CONSTRAINT "ministerio_passos_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_passos" ADD CONSTRAINT "ministerio_passos_ministerio_id_ministerios_id_fk" FOREIGN KEY ("ministerio_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_passos_feitos" ADD CONSTRAINT "ministerio_passos_feitos_passo_id_ministerio_passos_id_fk" FOREIGN KEY ("passo_id") REFERENCES "public"."ministerio_passos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_passos_feitos" ADD CONSTRAINT "ministerio_passos_feitos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_passos_feitos" ADD CONSTRAINT "ministerio_passos_feitos_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_passos_feitos" ADD CONSTRAINT "ministerio_passos_feitos_ministerio_id_ministerios_id_fk" FOREIGN KEY ("ministerio_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ministerio_passos_igreja_id_idx" ON "ministerio_passos" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "ministerio_passos_ministerio_id_idx" ON "ministerio_passos" USING btree ("ministerio_id");--> statement-breakpoint
CREATE INDEX "ministerio_passos_feitos_usuario_id_idx" ON "ministerio_passos_feitos" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "ministerio_passos_feitos_ministerio_id_idx" ON "ministerio_passos_feitos" USING btree ("ministerio_id");--> statement-breakpoint
CREATE INDEX "ministerio_passos_feitos_igreja_id_idx" ON "ministerio_passos_feitos" USING btree ("igreja_id");--> statement-breakpoint
-- Escrito à mão: os passos, quem é do ministério (ou da liderança) lê e só a liderança mexe;
-- o que cada pessoa fez, ela vê, marca e desmarca; a liderança do ministério só vê.
ALTER TABLE ministerio_passos ADD CONSTRAINT ministerio_passos_titulo CHECK (char_length(titulo) BETWEEN 3 AND 120);
--> statement-breakpoint
ALTER TABLE ministerio_passos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_passos ON ministerio_passos FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND (mgb_na_conversa(ministerio_id) OR mgb_lidera_ministerio(ministerio_id)));
--> statement-breakpoint
CREATE POLICY criar_passo ON ministerio_passos FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual()
    AND EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = ministerio_id AND mi.igreja_id = mgb_igreja_atual())
    AND mgb_lidera_ministerio(ministerio_id));
--> statement-breakpoint
CREATE POLICY mudar_passo ON ministerio_passos FOR UPDATE
  USING (igreja_id = mgb_igreja_atual() AND mgb_lidera_ministerio(ministerio_id))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND mgb_lidera_ministerio(ministerio_id));
--> statement-breakpoint
CREATE POLICY apagar_passo ON ministerio_passos FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND mgb_lidera_ministerio(ministerio_id));
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON ministerio_passos TO mgb_app;
--> statement-breakpoint
GRANT UPDATE (titulo, ordem, alterado_em) ON ministerio_passos TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON ministerio_passos FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
ALTER TABLE ministerio_passos_feitos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_passos_feitos ON ministerio_passos_feitos FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND (usuario_id = mgb_usuario_atual() OR mgb_lidera_ministerio(ministerio_id)));
--> statement-breakpoint
CREATE POLICY marcar_passo ON ministerio_passos_feitos FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual() AND mgb_na_conversa(ministerio_id)
    AND EXISTS (SELECT 1 FROM ministerio_passos p WHERE p.id = passo_id AND p.ministerio_id = ministerio_passos_feitos.ministerio_id
      AND p.igreja_id = mgb_igreja_atual()));
--> statement-breakpoint
CREATE POLICY desmarcar_passo ON ministerio_passos_feitos FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON ministerio_passos_feitos TO mgb_app;
