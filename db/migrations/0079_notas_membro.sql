CREATE TABLE "notas_membro" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"membro_id" uuid NOT NULL,
	"autor_id" uuid,
	"texto" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notas_membro" ADD CONSTRAINT "notas_membro_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notas_membro" ADD CONSTRAINT "notas_membro_membro_id_membros_id_fk" FOREIGN KEY ("membro_id") REFERENCES "public"."membros"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notas_membro" ADD CONSTRAINT "notas_membro_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notas_membro_membro_id_idx" ON "notas_membro" USING btree ("membro_id");--> statement-breakpoint
CREATE INDEX "notas_membro_igreja_id_idx" ON "notas_membro" USING btree ("igreja_id");--> statement-breakpoint
ALTER TABLE notas_membro ADD CONSTRAINT notas_membro_texto CHECK (char_length(texto) BETWEEN 1 AND 1000);
--> statement-breakpoint
ALTER TABLE notas_membro ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY so_lideranca ON notas_membro FOR ALL
  USING (igreja_id = mgb_igreja_atual() AND mgb_na_lideranca()
    AND NOT EXISTS (SELECT 1 FROM membros m WHERE m.id = notas_membro.membro_id AND m.usuario_id = mgb_usuario_atual()))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND mgb_na_lideranca()
    AND EXISTS (SELECT 1 FROM membros m WHERE m.id = membro_id AND m.igreja_id = mgb_igreja_atual() AND m.usuario_id IS DISTINCT FROM mgb_usuario_atual()));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON notas_membro TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON notas_membro FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
