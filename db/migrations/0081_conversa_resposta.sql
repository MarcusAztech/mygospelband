ALTER TABLE "conversa_mensagens" ADD COLUMN "resposta_a_id" uuid;--> statement-breakpoint
ALTER TABLE "conversa_mensagens" ADD CONSTRAINT "conversa_mensagens_resposta_a_id_fk" FOREIGN KEY ("resposta_a_id") REFERENCES "public"."conversa_mensagens"("id") ON DELETE SET NULL;--> statement-breakpoint
CREATE INDEX "conversa_mensagens_resposta_a_id_idx" ON "conversa_mensagens" USING btree ("resposta_a_id");
