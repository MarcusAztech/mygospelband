ALTER TABLE "conversa_enquetes" ADD COLUMN "encerrada_em" timestamp with time zone;--> statement-breakpoint
-- Escrito à mão: quem fez a enquete ou a liderança encerra e reabre. Encerrada, ninguém vota nem tira o voto.
CREATE POLICY encerrar_enquete ON conversa_enquetes FOR UPDATE
  USING (igreja_id = mgb_igreja_atual() AND (mgb_na_lideranca()
    OR EXISTS (SELECT 1 FROM conversa_mensagens c WHERE c.id = conversa_enquetes.mensagem_id AND c.autor_id = mgb_usuario_atual())))
  WITH CHECK (igreja_id = mgb_igreja_atual());--> statement-breakpoint
GRANT UPDATE (encerrada_em) ON conversa_enquetes TO mgb_app;--> statement-breakpoint
DROP POLICY votar ON conversa_votos;--> statement-breakpoint
CREATE POLICY votar ON conversa_votos FOR INSERT
  WITH CHECK (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual()
    AND EXISTS (SELECT 1 FROM conversa_mensagens c JOIN conversa_enquetes e ON e.mensagem_id = c.id
      WHERE c.id = conversa_votos.mensagem_id AND c.igreja_id = conversa_votos.igreja_id AND c.apagada_em IS NULL
        AND e.encerrada_em IS NULL AND conversa_votos.opcao < cardinality(e.opcoes)));--> statement-breakpoint
DROP POLICY tirar_voto ON conversa_votos;--> statement-breakpoint
CREATE POLICY tirar_voto ON conversa_votos FOR DELETE
  USING (igreja_id = mgb_igreja_atual() AND usuario_id = mgb_usuario_atual()
    AND EXISTS (SELECT 1 FROM conversa_enquetes e WHERE e.mensagem_id = conversa_votos.mensagem_id AND e.encerrada_em IS NULL));
