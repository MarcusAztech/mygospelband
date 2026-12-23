CREATE TABLE "recados_lidos" (
	"igreja_id" uuid NOT NULL,
	"recado_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"lido_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recados_lidos_recado_id_usuario_id_pk" PRIMARY KEY("recado_id","usuario_id")
);
--> statement-breakpoint
ALTER TABLE "recados_lidos" ADD CONSTRAINT "recados_lidos_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recados_lidos" ADD CONSTRAINT "recados_lidos_recado_id_recados_id_fk" FOREIGN KEY ("recado_id") REFERENCES "public"."recados"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recados_lidos" ADD CONSTRAINT "recados_lidos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recados_lidos_igreja_id_idx" ON "recados_lidos" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "recados_lidos_usuario_id_idx" ON "recados_lidos" USING btree ("usuario_id");--> statement-breakpoint
ALTER TABLE recados_lidos ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Cada pessoa vê a própria leitura; a liderança vê a de todos da igreja.
CREATE POLICY ler_leituras ON recados_lidos FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND (usuario_id = mgb_usuario_atual() OR mgb_na_lideranca()));--> statement-breakpoint
-- Marca só a própria leitura, num recado da igreja atual.
CREATE POLICY marcar_leitura ON recados_lidos FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual()
    AND EXISTS (SELECT 1 FROM recados r WHERE r.id = recado_id AND r.igreja_id = recados_lidos.igreja_id));--> statement-breakpoint
GRANT SELECT, INSERT ON recados_lidos TO mgb_app;
