CREATE TABLE "batidas_combinadas" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"musica_id" uuid NOT NULL,
	"instrumento" text NOT NULL,
	"batida_id" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "batidas_combinadas" ADD CONSTRAINT "batidas_combinadas_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batidas_combinadas" ADD CONSTRAINT "batidas_combinadas_musica_id_musicas_id_fk" FOREIGN KEY ("musica_id") REFERENCES "public"."musicas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "batidas_combinadas_uma" ON "batidas_combinadas" USING btree ("igreja_id","musica_id","instrumento");--> statement-breakpoint
CREATE INDEX "batidas_combinadas_musica_id_idx" ON "batidas_combinadas" USING btree ("musica_id");
--> statement-breakpoint
-- Escrito à mão: quem é da igreja lê o que foi combinado; só a liderança escreve.
ALTER TABLE batidas_combinadas ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY igreja_le ON batidas_combinadas FOR SELECT USING (igreja_id = mgb_igreja_atual() AND EXISTS (
  SELECT 1 FROM membros m WHERE m.igreja_id = batidas_combinadas.igreja_id AND m.usuario_id = mgb_usuario_atual()));
--> statement-breakpoint
CREATE POLICY lideranca_escreve ON batidas_combinadas FOR ALL
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = batidas_combinadas.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = batidas_combinadas.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON batidas_combinadas TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON batidas_combinadas FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
