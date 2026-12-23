CREATE TABLE "conversa_salvas" (
	"igreja_id" uuid NOT NULL,
	"mensagem_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversa_salvas_mensagem_id_usuario_id_pk" PRIMARY KEY("mensagem_id","usuario_id")
);
--> statement-breakpoint
ALTER TABLE "conversa_salvas" ADD CONSTRAINT "conversa_salvas_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_salvas" ADD CONSTRAINT "conversa_salvas_mensagem_id_conversa_mensagens_id_fk" FOREIGN KEY ("mensagem_id") REFERENCES "public"."conversa_mensagens"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_salvas" ADD CONSTRAINT "conversa_salvas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversa_salvas_igreja_id_idx" ON "conversa_salvas" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "conversa_salvas_usuario_id_idx" ON "conversa_salvas" USING btree ("usuario_id");--> statement-breakpoint
-- Escrito à mão: cada pessoa vê, guarda e tira só as próprias. Guarda só mensagem que pode ler e que não foi apagada.
ALTER TABLE conversa_salvas ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY ler_salvas ON conversa_salvas FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual());--> statement-breakpoint
CREATE POLICY salvar ON conversa_salvas FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual()
    AND EXISTS (SELECT 1 FROM conversa_mensagens c WHERE c.id = mensagem_id AND c.igreja_id = conversa_salvas.igreja_id AND c.apagada_em IS NULL));--> statement-breakpoint
CREATE POLICY tirar_salva ON conversa_salvas FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual());--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON conversa_salvas TO mgb_app;
