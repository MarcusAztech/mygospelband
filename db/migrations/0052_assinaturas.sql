CREATE TABLE "assinaturas" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"responsavel_id" uuid,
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
	CONSTRAINT "assinaturas_igrejaId_unique" UNIQUE("igreja_id"),
	CONSTRAINT "assinaturas_stripeCliente_unique" UNIQUE("stripe_cliente")
);
--> statement-breakpoint
ALTER TABLE "assinaturas" ADD CONSTRAINT "assinaturas_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assinaturas" ADD CONSTRAINT "assinaturas_responsavel_id_usuarios_id_fk" FOREIGN KEY ("responsavel_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX assinaturas_responsavel_id_idx ON assinaturas (responsavel_id);
--> statement-breakpoint
ALTER TABLE assinaturas ADD CONSTRAINT assinaturas_situacao CHECK (situacao IN ('processando', 'ativa', 'atrasada', 'encerrada'));
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON assinaturas FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
-- Escrito à mão: a igreja só lê a própria assinatura. Gravar é só pelas funções abaixo, com o que veio do Stripe.
ALTER TABLE assinaturas ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ler_da_igreja ON assinaturas FOR SELECT USING (igreja_id = mgb_igreja_atual());
--> statement-breakpoint
GRANT SELECT ON assinaturas TO mgb_app;
--> statement-breakpoint
-- Guarda o cliente do Stripe da igreja e quem está contratando. Se já havia um, vale o primeiro.
CREATE FUNCTION mgb_assinatura_cliente(p_cliente text) RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_igreja uuid := mgb_igreja_atual();
  v_usuario uuid := mgb_usuario_atual();
  v_cliente text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM membros WHERE igreja_id = v_igreja AND usuario_id = v_usuario AND papel IN ('lider', 'admin')) THEN
    RAISE EXCEPTION 'só a liderança contrata' USING ERRCODE = '42501';
  END IF;
  INSERT INTO assinaturas (igreja_id, responsavel_id, stripe_cliente) VALUES (v_igreja, v_usuario, p_cliente)
  ON CONFLICT (igreja_id) DO UPDATE SET responsavel_id = EXCLUDED.responsavel_id
  RETURNING stripe_cliente INTO v_cliente;
  RETURN v_cliente;
END;
$$;
--> statement-breakpoint
-- Grava o que o Stripe diz da assinatura deste cliente. Devolve false quando o cliente não é de nenhuma igreja.
CREATE FUNCTION mgb_assinatura_gravar(
  p_cliente text, p_assinatura text, p_plano text, p_centavos integer, p_situacao text, p_proxima timestamptz, p_cancela boolean
) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  antes assinaturas%ROWTYPE;
BEGIN
  SELECT * INTO antes FROM assinaturas WHERE stripe_cliente = p_cliente FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE assinaturas SET stripe_assinatura = p_assinatura, plano = p_plano, centavos = p_centavos, situacao = p_situacao,
    proxima_cobranca = p_proxima, cancela_no_fim = p_cancela
  WHERE id = antes.id;
  IF (antes.plano, antes.situacao, antes.cancela_no_fim) IS DISTINCT FROM (p_plano, p_situacao, p_cancela) THEN
    INSERT INTO auditoria (igreja_id, acao, entidade, entidade_id, depois, via)
    VALUES (antes.igreja_id, 'atualizar', 'assinaturas', antes.id,
      jsonb_build_object('plano', p_plano, 'situacao', p_situacao, 'cancelaNoFim', p_cancela), 'sistema');
  END IF;
  RETURN true;
END;
$$;
--> statement-breakpoint
-- Assinaturas que renovam nos próximos 7 dias, uma vez por cobrança. Vai para quem contratou;
-- se a pessoa saiu da liderança, para toda a liderança.
CREATE FUNCTION mgb_renovacoes_reservar(p_limite integer)
RETURNS TABLE (igreja_id uuid, igreja text, email text, nome text, plano text, centavos integer, proxima_cobranca timestamptz)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH novas AS (
    UPDATE assinaturas a SET renovacao_avisada = a.proxima_cobranca
     WHERE a.id IN (
       SELECT s.id FROM assinaturas s
        WHERE s.situacao = 'ativa' AND NOT s.cancela_no_fim
          AND s.proxima_cobranca > now() AND s.proxima_cobranca <= now() + interval '7 days'
          AND s.renovacao_avisada IS DISTINCT FROM s.proxima_cobranca
        LIMIT p_limite FOR UPDATE SKIP LOCKED)
    RETURNING a.*
  )
  SELECT n.igreja_id, i.nome, u.email, u.nome, n.plano, n.centavos, n.proxima_cobranca
    FROM novas n JOIN igrejas i ON i.id = n.igreja_id
    JOIN membros m ON m.igreja_id = n.igreja_id AND m.papel IN ('lider', 'admin')
    JOIN usuarios u ON u.id = m.usuario_id
   WHERE u.id = n.responsavel_id OR NOT EXISTS (
     SELECT 1 FROM membros r WHERE r.igreja_id = n.igreja_id AND r.usuario_id = n.responsavel_id AND r.papel IN ('lider', 'admin'));
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_assinatura_cliente(text), mgb_assinatura_gravar(text, text, text, integer, text, timestamptz, boolean), mgb_renovacoes_reservar(integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_assinatura_cliente(text), mgb_assinatura_gravar(text, text, text, integer, text, timestamptz, boolean), mgb_renovacoes_reservar(integer) TO mgb_app;
