CREATE TABLE "culto_retornos" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"culto_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"nota" smallint NOT NULL,
	"funcionou" text,
	"melhorar" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "culto_retornos" ADD CONSTRAINT "culto_retornos_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "culto_retornos" ADD CONSTRAINT "culto_retornos_culto_id_cultos_id_fk" FOREIGN KEY ("culto_id") REFERENCES "public"."cultos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "culto_retornos" ADD CONSTRAINT "culto_retornos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "culto_retornos_unico" ON "culto_retornos" USING btree ("culto_id","usuario_id");--> statement-breakpoint
CREATE INDEX "culto_retornos_igreja_id_idx" ON "culto_retornos" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "culto_retornos_usuario_id_idx" ON "culto_retornos" USING btree ("usuario_id");--> statement-breakpoint
ALTER TABLE culto_retornos ADD CONSTRAINT culto_retornos_nota CHECK (nota BETWEEN 1 AND 3);
--> statement-breakpoint
ALTER TABLE culto_retornos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_meu_ou_lideranca ON culto_retornos FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND (usuario_id = mgb_usuario_atual() OR EXISTS (SELECT 1 FROM membros m
    WHERE m.igreja_id = culto_retornos.igreja_id AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin'))));
--> statement-breakpoint
CREATE POLICY escrever_o_meu ON culto_retornos FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual()
    AND EXISTS (SELECT 1 FROM cultos c WHERE c.id = culto_id AND c.igreja_id = mgb_igreja_atual()));
--> statement-breakpoint
CREATE POLICY mudar_o_meu ON culto_retornos FOR UPDATE
  USING (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual())
  WITH CHECK (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual());
--> statement-breakpoint
CREATE POLICY apagar_o_meu ON culto_retornos FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON culto_retornos TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON culto_retornos FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
