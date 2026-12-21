CREATE TYPE "public"."estado_aviso" AS ENUM('enviando', 'enviado', 'falhou');--> statement-breakpoint
CREATE TYPE "public"."tipo_aviso" AS ENUM('escalado', 'lembrete');--> statement-breakpoint
CREATE TABLE "avisos" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"escala_id" uuid NOT NULL,
	"tipo" "tipo_aviso" NOT NULL,
	"estado" "estado_aviso" DEFAULT 'enviando' NOT NULL,
	"tentativas" smallint DEFAULT 1 NOT NULL,
	"erro" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "avisos_escala_tipo" UNIQUE("escala_id","tipo")
);
--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "avisos_email" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "avisos" ADD CONSTRAINT "avisos_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "avisos" ADD CONSTRAINT "avisos_escala_id_escalas_id_fk" FOREIGN KEY ("escala_id") REFERENCES "public"."escalas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint

-- Escrito à mão: avisos fica fechada ao usuário da API (RLS sem política, sem GRANT).
-- O trabalho de envio (na própria API) só passa pelas funções abaixo, que rodam como dono.
ALTER TABLE avisos ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON avisos FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
CREATE INDEX avisos_igreja_id_idx ON avisos (igreja_id);
--> statement-breakpoint

-- Reserva até p_limite avisos para enviar agora e devolve o que o e-mail precisa.
--  * escalado: entrou na escala há mais de 2 minutos (dá tempo de o líder desfazer) e há menos de 2 dias,
--    ainda pendente, culto no futuro;
--  * lembrete: culto nas próximas 24 horas, não recusou, e entrou na escala antes da véspera;
--  * de novo: falhou há mais de 10 minutos (até 3 tentativas) ou ficou "enviando" por mais de 15 minutos.
-- Só membros com e-mail e avisos ligados. Convidados de fora não recebem (o líder chama pelo WhatsApp).
CREATE FUNCTION mgb_avisos_reservar(p_limite integer)
RETURNS TABLE (aviso_id uuid, tipo tipo_aviso, escala_id uuid, usuario_id uuid, email text, nome text,
               igreja text, ministerio text, culto_id uuid, data timestamptz, local text, funcao text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_ids uuid[];
BEGIN
  WITH candidatos AS (
    SELECT e.id AS escala, e.igreja_id, 'escalado'::tipo_aviso AS tipo
      FROM escalas e JOIN cultos c ON c.id = e.culto_id
      JOIN membros m ON m.id = e.membro_id JOIN usuarios u ON u.id = m.usuario_id
     WHERE e.confirmacao = 'pendente' AND c.data > now() AND u.avisos_email
       AND e.criado_em < now() - interval '2 minutes' AND e.criado_em > now() - interval '2 days'
       AND NOT EXISTS (SELECT 1 FROM avisos a WHERE a.escala_id = e.id AND a.tipo = 'escalado')
    UNION ALL
    SELECT e.id, e.igreja_id, 'lembrete'::tipo_aviso
      FROM escalas e JOIN cultos c ON c.id = e.culto_id
      JOIN membros m ON m.id = e.membro_id JOIN usuarios u ON u.id = m.usuario_id
     WHERE e.confirmacao <> 'recusado' AND u.avisos_email
       AND c.data > now() AND c.data <= now() + interval '24 hours'
       AND e.criado_em < c.data - interval '24 hours'
       AND NOT EXISTS (SELECT 1 FROM avisos a WHERE a.escala_id = e.id AND a.tipo = 'lembrete')
  ), novos AS (
    INSERT INTO avisos (igreja_id, escala_id, tipo)
    SELECT igreja_id, escala, tipo FROM candidatos LIMIT p_limite
    ON CONFLICT ON CONSTRAINT avisos_escala_tipo DO NOTHING
    RETURNING id
  ), de_novo AS (
    UPDATE avisos a SET estado = 'enviando', tentativas = a.tentativas + 1, erro = NULL
     WHERE a.id IN (
       SELECT id FROM avisos
        WHERE (estado = 'falhou' AND tentativas < 3 AND alterado_em < now() - interval '10 minutes')
           OR (estado = 'enviando' AND alterado_em < now() - interval '15 minutes')
        LIMIT p_limite FOR UPDATE SKIP LOCKED)
    RETURNING a.id
  )
  SELECT array_agg(id) INTO v_ids FROM (SELECT id FROM novos UNION ALL SELECT id FROM de_novo) t;

  RETURN QUERY
  SELECT a.id, a.tipo, e.id, u.id, u.email, u.nome, i.nome, mi.nome, c.id, c.data, c.local, e.funcao
    FROM avisos a
    JOIN escalas e ON e.id = a.escala_id JOIN cultos c ON c.id = e.culto_id
    JOIN igrejas i ON i.id = a.igreja_id
    JOIN membros m ON m.id = e.membro_id JOIN usuarios u ON u.id = m.usuario_id
    LEFT JOIN ministerios mi ON mi.id = c.ministerio_id
   WHERE a.id = ANY (coalesce(v_ids, '{}'));
END;
$$;
--> statement-breakpoint

-- Resultado do envio: sem erro = enviado; com erro = falhou (volta a tentar pela regra acima).
CREATE FUNCTION mgb_avisos_resultado(p_aviso uuid, p_erro text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  UPDATE avisos SET estado = CASE WHEN p_erro IS NULL THEN 'enviado'::estado_aviso ELSE 'falhou'::estado_aviso END,
                    erro = left(p_erro, 500)
   WHERE id = p_aviso;
$$;
--> statement-breakpoint

-- Dados da escala para a página do link do e-mail (o link é assinado pela API).
CREATE FUNCTION mgb_escala_do_aviso(p_escala uuid)
RETURNS TABLE (nome text, igreja text, ministerio text, data timestamptz, local text, funcao text, confirmacao confirmacao_escala)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT u.nome, i.nome, mi.nome, c.data, c.local, e.funcao, e.confirmacao
    FROM escalas e JOIN cultos c ON c.id = e.culto_id JOIN igrejas i ON i.id = e.igreja_id
    JOIN membros m ON m.id = e.membro_id JOIN usuarios u ON u.id = m.usuario_id
    LEFT JOIN ministerios mi ON mi.id = c.ministerio_id
   WHERE e.id = p_escala;
$$;
--> statement-breakpoint

-- Responde a escala pelo link do e-mail (só antes do culto) e registra na auditoria como a própria pessoa.
CREATE FUNCTION mgb_escala_responder_por_aviso(p_escala uuid, p_resposta confirmacao_escala) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_igreja uuid;
  v_usuario uuid;
  v_antes confirmacao_escala;
BEGIN
  IF p_resposta = 'pendente' THEN RETURN false; END IF;
  SELECT e.igreja_id, m.usuario_id, e.confirmacao INTO v_igreja, v_usuario, v_antes
    FROM escalas e JOIN cultos c ON c.id = e.culto_id JOIN membros m ON m.id = e.membro_id
   WHERE e.id = p_escala AND c.data > now()
   FOR UPDATE OF e;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE escalas SET confirmacao = p_resposta WHERE id = p_escala;
  INSERT INTO auditoria (igreja_id, usuario_id, acao, entidade, entidade_id, antes, depois, via)
  VALUES (v_igreja, v_usuario, p_resposta::text, 'escalas', p_escala,
          jsonb_build_object('confirmacao', v_antes), jsonb_build_object('confirmacao', p_resposta, 'por', 'e-mail'), 'sistema');
  RETURN true;
END;
$$;
--> statement-breakpoint

-- Desliga os avisos por e-mail pelo link "parar de receber".
CREATE FUNCTION mgb_avisos_parar(p_usuario uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  UPDATE usuarios SET avisos_email = false WHERE id = p_usuario;
$$;
