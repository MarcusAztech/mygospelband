ALTER TABLE "consentimentos" ADD COLUMN "retirado_em" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "consentimentos_um_valendo" ON "consentimentos" USING btree ("menor_id") WHERE "consentimentos"."aceito_em" is not null and "consentimentos"."retirado_em" is null;--> statement-breakpoint
-- Escrito à mão: quem responde é o responsável, que não tem conta. O app só lê a tabela; escrever passa por aqui,
-- e a rota só chama depois de conferir a assinatura do link.
CREATE FUNCTION mgb_consentimento_autorizar(menor uuid, nome text, contato text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  INSERT INTO consentimentos (menor_id, responsavel_nome, responsavel_contato, autoriza, aceito_em)
  VALUES (menor, nome, contato, '{"professor_ia": true}', now())
  ON CONFLICT (menor_id) WHERE aceito_em IS NOT NULL AND retirado_em IS NULL DO NOTHING
$$;
--> statement-breakpoint
CREATE FUNCTION mgb_consentimento_retirar(menor uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  UPDATE consentimentos SET retirado_em = now() WHERE menor_id = menor AND aceito_em IS NOT NULL AND retirado_em IS NULL
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_consentimento_autorizar(uuid, text, text), mgb_consentimento_retirar(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_consentimento_autorizar(uuid, text, text), mgb_consentimento_retirar(uuid) TO mgb_app;
