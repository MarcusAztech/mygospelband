CREATE TABLE "ministerio_sugestoes" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"ministerio_id" uuid NOT NULL,
	"autor_id" uuid,
	"texto" text NOT NULL,
	"lida_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ministerio_sugestoes" ADD CONSTRAINT "ministerio_sugestoes_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_sugestoes" ADD CONSTRAINT "ministerio_sugestoes_ministerio_id_ministerios_id_fk" FOREIGN KEY ("ministerio_id") REFERENCES "public"."ministerios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ministerio_sugestoes" ADD CONSTRAINT "ministerio_sugestoes_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ministerio_sugestoes_igreja_id_idx" ON "ministerio_sugestoes" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "ministerio_sugestoes_ministerio_id_idx" ON "ministerio_sugestoes" USING btree ("ministerio_id");--> statement-breakpoint
CREATE INDEX "ministerio_sugestoes_autor_id_idx" ON "ministerio_sugestoes" USING btree ("autor_id");--> statement-breakpoint
-- Escrito à mão: cada um vê as suas (com nome); a liderança da igreja e quem lidera o ministério veem todas.
-- Anônima = autor_id nulo, então nem a liderança nem o próprio autor a associam a alguém depois.
ALTER TABLE ministerio_sugestoes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_sugestoes ON ministerio_sugestoes FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND (
    autor_id = mgb_usuario_atual()
    OR EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = ministerio_sugestoes.igreja_id AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin'))
    OR EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = ministerio_sugestoes.ministerio_id AND mi.lider_id = mgb_usuario_atual())));
--> statement-breakpoint
CREATE POLICY mandar_sugestao ON ministerio_sugestoes FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND lida_em IS NULL
    AND (autor_id IS NULL OR autor_id = mgb_usuario_atual())
    AND EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = ministerio_id AND mi.igreja_id = mgb_igreja_atual())
    AND mgb_na_conversa(ministerio_id));
--> statement-breakpoint
CREATE POLICY lideranca_cuida ON ministerio_sugestoes FOR UPDATE
  USING (igreja_id = mgb_igreja_atual() AND (
    EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = ministerio_sugestoes.igreja_id AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin'))
    OR EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = ministerio_sugestoes.ministerio_id AND mi.lider_id = mgb_usuario_atual())))
  WITH CHECK (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
CREATE POLICY lideranca_apaga ON ministerio_sugestoes FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND (
    EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = ministerio_sugestoes.igreja_id AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin'))
    OR EXISTS (SELECT 1 FROM ministerios mi WHERE mi.id = ministerio_sugestoes.ministerio_id AND mi.lider_id = mgb_usuario_atual())));
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON ministerio_sugestoes TO mgb_app;
--> statement-breakpoint
GRANT UPDATE (lida_em, alterado_em) ON ministerio_sugestoes TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON ministerio_sugestoes FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
