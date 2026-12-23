CREATE TABLE "lixeira_cultos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"igreja_id" uuid NOT NULL,
	"apagado_por" uuid,
	"apagado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"dados" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lixeira_cultos" ADD CONSTRAINT "lixeira_cultos_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lixeira_cultos" ADD CONSTRAINT "lixeira_cultos_apagado_por_usuarios_id_fk" FOREIGN KEY ("apagado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lixeira_cultos_igreja_id_idx" ON "lixeira_cultos" USING btree ("igreja_id");--> statement-breakpoint
-- Só a liderança da igreja vê e mexe na lixeira (os dados podem ter contato de convidado).
ALTER TABLE lixeira_cultos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lideranca ON lixeira_cultos FOR ALL
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = lixeira_cultos.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')))
  WITH CHECK (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM membros m WHERE m.igreja_id = lixeira_cultos.igreja_id
    AND m.usuario_id = mgb_usuario_atual() AND m.papel IN ('lider', 'admin')));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON lixeira_cultos TO mgb_app;
