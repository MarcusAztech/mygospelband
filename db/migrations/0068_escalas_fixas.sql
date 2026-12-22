CREATE TABLE "escalas_fixas" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"ministerio_id" uuid NOT NULL,
	"membro_id" uuid NOT NULL,
	"instrumento" "instrumento" NOT NULL,
	"recorrencia" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "escalas_fixas" ADD CONSTRAINT "escalas_fixas_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "escalas_fixas" ADD CONSTRAINT "escalas_fixas_ministerio_id_ministerios_id_fk" FOREIGN KEY ("ministerio_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "escalas_fixas" ADD CONSTRAINT "escalas_fixas_membro_id_membros_id_fk" FOREIGN KEY ("membro_id") REFERENCES "public"."membros"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "escalas_fixas_unico" ON "escalas_fixas" USING btree ("ministerio_id","membro_id","instrumento","recorrencia");--> statement-breakpoint
CREATE INDEX "escalas_fixas_igreja_id_idx" ON "escalas_fixas" USING btree ("igreja_id");
--> statement-breakpoint
CREATE INDEX "escalas_fixas_membro_id_idx" ON "escalas_fixas" USING btree ("membro_id");
--> statement-breakpoint
ALTER TABLE escalas_fixas ADD CONSTRAINT escalas_fixas_recorrencia
  CHECK (recorrencia ~ '^FREQ=(WEEKLY;BYDAY=(SU|MO|TU|WE|TH|FR|SA)|MONTHLY;BYDAY=(-1|[1-4])(SU|MO|TU|WE|TH|FR|SA))$');
--> statement-breakpoint
ALTER TABLE escalas_fixas ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_na_igreja ON escalas_fixas FOR SELECT USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE POLICY lideranca_escreve ON escalas_fixas FOR ALL
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = escalas_fixas.igreja_id AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = escalas_fixas.igreja_id AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin'))
    AND EXISTS (SELECT 1 FROM ministerio_membros mm WHERE mm.ministerio_id = escalas_fixas.ministerio_id AND mm.membro_id = escalas_fixas.membro_id AND mm.igreja_id = mgb_igreja_atual()));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON escalas_fixas TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON escalas_fixas FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
