CREATE TABLE "assinaturas_pessoais" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"stripe_cliente" text NOT NULL,
	"stripe_assinatura" text,
	"plano" text,
	"centavos" integer,
	"situacao" text,
	"proxima_cobranca" timestamp with time zone,
	"cancela_no_fim" boolean DEFAULT false NOT NULL,
	"renovacao_avisada" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assinaturas_pessoais_stripeCliente_unique" UNIQUE("stripe_cliente")
);
--> statement-breakpoint
ALTER TABLE "assinaturas_pessoais" ADD CONSTRAINT "assinaturas_pessoais_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE assinaturas_pessoais ADD CONSTRAINT assinaturas_pessoais_situacao CHECK (situacao IN ('processando', 'ativa', 'atrasada', 'encerrada'));
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON assinaturas_pessoais FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- Escrito à mão: cada pessoa só lê a própria assinatura. Gravar é só pelas funções abaixo, com o que veio do Stripe.
ALTER TABLE assinaturas_pessoais ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_a_propria ON assinaturas_pessoais FOR SELECT USING (usuario_id = mgb_usuario_atual());
--> statement-breakpoint
GRANT SELECT ON assinaturas_pessoais TO mgb_app;
--> statement-breakpoint
-- Guarda o cliente do Stripe da pessoa logada. Se já havia um, vale o primeiro.
CREATE FUNCTION mgb_assinatura_pessoal_cliente(p_cliente text) RETURNS text
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  INSERT INTO assinaturas_pessoais AS a (usuario_id, stripe_cliente) VALUES (mgb_usuario_atual(), p_cliente)
  ON CONFLICT (usuario_id) DO UPDATE SET stripe_cliente = a.stripe_cliente
  RETURNING stripe_cliente;
$$;
--> statement-breakpoint
-- Grava o que o Stripe diz da assinatura deste cliente. Devolve false quando o cliente não é de nenhuma pessoa.
CREATE FUNCTION mgb_assinatura_pessoal_gravar(
  p_cliente text, p_assinatura text, p_plano text, p_centavos integer, p_situacao text, p_proxima timestamptz, p_cancela boolean
) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE assinaturas_pessoais SET stripe_assinatura = p_assinatura, plano = p_plano, centavos = p_centavos, situacao = p_situacao,
    proxima_cobranca = p_proxima, cancela_no_fim = p_cancela
  WHERE stripe_cliente = p_cliente;
  RETURN FOUND;
END;
$$;
--> statement-breakpoint
-- Uma igreja da pessoa logada com assinatura valendo e sem cancelamento marcado. Diz só o nome: valor e situação são da liderança.
CREATE FUNCTION mgb_igreja_que_cobre() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT i.nome FROM membros m JOIN igrejas i ON i.id = m.igreja_id JOIN assinaturas a ON a.igreja_id = i.id
   WHERE m.usuario_id = mgb_usuario_atual() AND a.situacao = 'ativa' AND NOT a.cancela_no_fim
   ORDER BY i.nome LIMIT 1;
$$;
--> statement-breakpoint
-- Assinaturas pessoais que renovam nos próximos 7 dias, uma vez por cobrança.
CREATE FUNCTION mgb_renovacoes_pessoais_reservar(p_limite integer)
RETURNS TABLE (usuario_id uuid, email text, nome text, plano text, centavos integer, proxima_cobranca timestamptz)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH novas AS (
    UPDATE assinaturas_pessoais a SET renovacao_avisada = a.proxima_cobranca
     WHERE a.usuario_id IN (
       SELECT s.usuario_id FROM assinaturas_pessoais s
        WHERE s.situacao = 'ativa' AND NOT s.cancela_no_fim
          AND s.proxima_cobranca > now() AND s.proxima_cobranca <= now() + interval '7 days'
          AND s.renovacao_avisada IS DISTINCT FROM s.proxima_cobranca
        LIMIT p_limite FOR UPDATE SKIP LOCKED)
    RETURNING a.*
  )
  SELECT u.id, u.email, u.nome, n.plano, n.centavos, n.proxima_cobranca FROM novas n JOIN usuarios u ON u.id = n.usuario_id;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_assinatura_pessoal_cliente(text), mgb_assinatura_pessoal_gravar(text, text, text, integer, text, timestamptz, boolean), mgb_igreja_que_cobre(), mgb_renovacoes_pessoais_reservar(integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_assinatura_pessoal_cliente(text), mgb_assinatura_pessoal_gravar(text, text, text, integer, text, timestamptz, boolean), mgb_igreja_que_cobre(), mgb_renovacoes_pessoais_reservar(integer) TO mgb_app;
