CREATE TABLE "conversa_reacoes" (
	"igreja_id" uuid NOT NULL,
	"mensagem_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"emoji" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversa_reacoes_mensagem_id_usuario_id_emoji_pk" PRIMARY KEY("mensagem_id","usuario_id","emoji")
);
--> statement-breakpoint
ALTER TABLE "conversa_reacoes" ADD CONSTRAINT "conversa_reacoes_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_reacoes" ADD CONSTRAINT "conversa_reacoes_mensagem_id_conversa_mensagens_id_fk" FOREIGN KEY ("mensagem_id") REFERENCES "public"."conversa_mensagens"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversa_reacoes" ADD CONSTRAINT "conversa_reacoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversa_reacoes_igreja_id_idx" ON "conversa_reacoes" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "conversa_reacoes_usuario_id_idx" ON "conversa_reacoes" USING btree ("usuario_id");--> statement-breakpoint
ALTER TABLE "conversa_reacoes" ADD CONSTRAINT "conversa_reacoes_emoji_ck" CHECK (emoji IN ('🙏', '❤️', '👍', '🔥', '🙌', '😂'));--> statement-breakpoint
ALTER TABLE conversa_reacoes ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Vê as reações quem vê a mensagem (a RLS de conversa_mensagens vale dentro do EXISTS).
CREATE POLICY ler_reacoes ON conversa_reacoes FOR SELECT
  USING (igreja_id = mgb_igreja_atual() AND EXISTS (SELECT 1 FROM conversa_mensagens c WHERE c.id = mensagem_id));--> statement-breakpoint
-- Reage só em nome próprio, numa mensagem que pode ler e que não foi apagada.
CREATE POLICY reagir ON conversa_reacoes FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual()
    AND EXISTS (SELECT 1 FROM conversa_mensagens c WHERE c.id = mensagem_id AND c.igreja_id = conversa_reacoes.igreja_id AND c.apagada_em IS NULL));--> statement-breakpoint
-- Tira só a própria reação.
CREATE POLICY tirar_reacao ON conversa_reacoes FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual());--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON conversa_reacoes TO mgb_app;
