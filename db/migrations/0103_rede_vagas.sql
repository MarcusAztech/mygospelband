CREATE TABLE "rede_vagas" (
	"id" uuid PRIMARY KEY DEFAULT uuid_generate_v7() NOT NULL,
	"autor_id" uuid NOT NULL,
	"igreja_id" uuid,
	"igreja_nome" text,
	"culto_id" uuid,
	"instrumento" "instrumento" NOT NULL,
	"quando" timestamp with time zone NOT NULL,
	"cidade_id" integer NOT NULL,
	"lat" real NOT NULL,
	"lon" real NOT NULL,
	"local" text NOT NULL,
	"detalhes" text DEFAULT '' NOT NULL,
	"valor_centavos" integer,
	"pede_veiculo" boolean DEFAULT false NOT NULL,
	"pede_instrumento" boolean DEFAULT false NOT NULL,
	"situacao" text DEFAULT 'aberta' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rede_convites" ADD COLUMN "vaga_id" uuid;--> statement-breakpoint
ALTER TABLE "rede_vagas" ADD CONSTRAINT "rede_vagas_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_vagas" ADD CONSTRAINT "rede_vagas_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rede_vagas" ADD CONSTRAINT "rede_vagas_culto_id_cultos_id_fk" FOREIGN KEY ("culto_id") REFERENCES "public"."cultos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rede_vagas_autor_id_idx" ON "rede_vagas" USING btree ("autor_id");--> statement-breakpoint
CREATE INDEX "rede_vagas_igreja_id_idx" ON "rede_vagas" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "rede_vagas_culto_id_idx" ON "rede_vagas" USING btree ("culto_id");--> statement-breakpoint
CREATE INDEX "rede_vagas_quando_idx" ON "rede_vagas" USING btree ("quando");--> statement-breakpoint
ALTER TABLE "rede_convites" ADD CONSTRAINT "rede_convites_vaga_id_rede_vagas_id_fk" FOREIGN KEY ("vaga_id") REFERENCES "public"."rede_vagas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rede_convites_vaga_id_idx" ON "rede_convites" USING btree ("vaga_id");--> statement-breakpoint
-- Escrito à mão. A vaga é de quem abriu; os outros leem por mgb_rede_vagas, sem endereço (ADR 0010). Quem se oferece ganha um convite com a vez de quem abriu.
ALTER TABLE rede_vagas ADD CONSTRAINT rede_vagas_valores CHECK (situacao IN ('aberta', 'fechada') AND (valor_centavos IS NULL OR valor_centavos > 0));
--> statement-breakpoint
CREATE UNIQUE INDEX rede_convites_uma_oferta_por_vaga ON rede_convites (vaga_id, para_id) WHERE vaga_id IS NOT NULL;
--> statement-breakpoint
ALTER TABLE rede_vagas ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY minhas_vagas ON rede_vagas FOR SELECT USING (autor_id = mgb_usuario_atual());
--> statement-breakpoint
CREATE POLICY abrir_vaga ON rede_vagas FOR INSERT WITH CHECK (autor_id = mgb_usuario_atual() AND situacao = 'aberta' AND mgb_rede_situacao() = 'liberado'
  AND (igreja_id IS NULL OR (igreja_id = mgb_igreja_atual() AND mgb_na_lideranca())));
--> statement-breakpoint
CREATE POLICY reabrir_vaga ON rede_vagas FOR UPDATE USING (autor_id = mgb_usuario_atual()) WITH CHECK (autor_id = mgb_usuario_atual() AND mgb_rede_situacao() = 'liberado');
--> statement-breakpoint
GRANT SELECT, INSERT ON rede_vagas TO mgb_app;
--> statement-breakpoint
GRANT UPDATE (situacao, alterado_em) ON rede_vagas TO mgb_app;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON rede_vagas FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint
CREATE FUNCTION mgb_rede_km(a_lat double precision, a_lon double precision, b_lat double precision, b_lon double precision) RETURNS double precision
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
  SELECT 12742 * asin(least(1, sqrt(power(sin(radians(b_lat - a_lat) / 2), 2) + cos(radians(a_lat)) * cos(radians(b_lat)) * power(sin(radians(b_lon - a_lon) / 2), 2))))
$$;
--> statement-breakpoint
-- Três jeitos de ler: as minhas (p_minhas), uma só (p_id) ou as abertas por perto. Endereço, encontro e quantos se ofereceram só para quem abriu.
CREATE FUNCTION mgb_rede_vagas(p_minhas boolean, p_id uuid, p_lat double precision, p_lon double precision, p_raio integer, p_instrumento instrumento, p_aceita text,
  p_limite integer, p_pular integer)
RETURNS TABLE (id uuid, autor_id uuid, nome text, avatar text, igreja_id uuid, igreja_nome text, culto_id uuid, instrumento text, quando timestamptz, cidade_id integer,
  km double precision, local text, detalhes text, valor_centavos integer, pede_veiculo boolean, pede_instrumento boolean, situacao text, ofertas integer, convite_id uuid, criado_em timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT v.id, v.autor_id, u.nome, u.avatar, v.igreja_id, v.igreja_nome, CASE WHEN e.meu THEN v.culto_id END, v.instrumento::text, v.quando, v.cidade_id,
      e.km, CASE WHEN e.meu THEN v.local END, v.detalhes, v.valor_centavos, v.pede_veiculo, v.pede_instrumento, v.situacao,
      CASE WHEN e.meu THEN (SELECT count(*)::integer FROM rede_convites c WHERE c.vaga_id = v.id AND c.situacao IN ('aberto', 'aceito')) ELSE 0 END, m.convite_id, v.criado_em
    FROM rede_vagas v JOIN usuarios u ON u.id = v.autor_id
    CROSS JOIN LATERAL (SELECT v.autor_id = mgb_usuario_atual() AS meu, CASE WHEN p_lat IS NOT NULL THEN mgb_rede_km(p_lat, p_lon, v.lat, v.lon) END AS km) e
    LEFT JOIN LATERAL (SELECT c.id AS convite_id FROM rede_convites c WHERE c.vaga_id = v.id AND c.para_id = mgb_usuario_atual()) m ON true
   WHERE CASE WHEN p_minhas THEN e.meu
              WHEN p_id IS NOT NULL AND v.id <> p_id THEN false
              WHEN p_id IS NOT NULL AND (e.meu OR m.convite_id IS NOT NULL) THEN true
              ELSE v.situacao = 'aberta' AND v.quando > now() AND mgb_rede_situacao() = 'liberado' AND mgb_rede_situacao_de(v.autor_id) = 'liberado' AND NOT mgb_rede_bloqueio_com(v.autor_id)
                AND (p_id IS NOT NULL OR (NOT e.meu AND e.km <= p_raio AND (p_instrumento IS NULL OR v.instrumento = p_instrumento)
                  AND (p_aceita IS NULL OR (p_aceita = 'voluntario') = (v.valor_centavos IS NULL)))) END
   ORDER BY v.quando > now() DESC, abs(extract(epoch FROM v.quando - now())), v.id LIMIT least(p_limite, 50) OFFSET p_pular
$$;
--> statement-breakpoint
-- Quem avisar da vaga nova: os 40 mais perto que tocam isso, topam ir até lá, aceitam o tipo de combinação e estão livres nessa hora.
CREATE FUNCTION mgb_rede_vaga_para_quem(p_vaga uuid) RETURNS uuid[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT ARRAY(SELECT p.usuario_id FROM rede_vagas v JOIN rede_perfis p ON p.visivel AND p.usuario_id <> v.autor_id AND v.instrumento = ANY (p.instrumentos)
      AND p.aceita IN (CASE WHEN v.valor_centavos IS NULL THEN 'voluntario' ELSE 'cache' END, 'os_dois')
      AND (v.valor_centavos IS NULL OR coalesce(p.cache_minimo_centavos, 0) <= v.valor_centavos) AND (NOT v.pede_veiculo OR p.veiculo) AND (NOT v.pede_instrumento OR p.instrumento_proprio)
      AND p.lat BETWEEN v.lat - p.raio_km / 110.0 AND v.lat + p.raio_km / 110.0 AND mgb_rede_km(v.lat, v.lon, p.lat, p.lon) <= p.raio_km
     WHERE v.id = p_vaga AND v.autor_id = mgb_usuario_atual() AND v.situacao = 'aberta' AND mgb_rede_situacao_de(p.usuario_id) = 'liberado' AND NOT mgb_rede_bloqueio_com(p.usuario_id)
       AND NOT EXISTS (SELECT 1 FROM rede_convites c WHERE c.para_id = p.usuario_id AND c.situacao = 'aceito' AND c.quando BETWEEN v.quando - interval '4 hours' AND v.quando + interval '4 hours')
     ORDER BY mgb_rede_km(v.lat, v.lon, p.lat, p.lon), p.usuario_id LIMIT 40)
$$;
--> statement-breakpoint
-- "Quero tocar": vira um convite daquela vaga, com o valor que a pessoa pede e a vez de quem abriu.
CREATE FUNCTION mgb_rede_oferecer(p_vaga uuid, p_valor integer, p_texto text) RETURNS TABLE (resultado text, convite_id uuid, avisar uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_eu uuid := mgb_usuario_atual();
  v rede_vagas%ROWTYPE;
  v_id uuid;
BEGIN
  SELECT * INTO v FROM rede_vagas x WHERE x.id = p_vaga FOR UPDATE;
  IF NOT FOUND OR v.autor_id = v_eu OR mgb_rede_bloqueio_com(v.autor_id) THEN RETURN QUERY SELECT 'nao_encontrado', NULL::uuid, NULL::uuid; RETURN; END IF;
  IF mgb_rede_situacao() <> 'liberado' THEN RETURN QUERY SELECT 'sem_acesso', NULL::uuid, NULL::uuid; RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM rede_perfis p WHERE p.usuario_id = v_eu) THEN RETURN QUERY SELECT 'sem_perfil', NULL::uuid, NULL::uuid; RETURN; END IF;
  IF v.situacao <> 'aberta' OR v.quando <= now() OR mgb_rede_situacao_de(v.autor_id) <> 'liberado' THEN RETURN QUERY SELECT 'vaga_fechada', NULL::uuid, NULL::uuid; RETURN; END IF;
  IF EXISTS (SELECT 1 FROM rede_convites c WHERE c.para_id = v_eu AND c.de_id = v.autor_id AND (c.vaga_id = v.id OR (c.quando = v.quando AND c.situacao IN ('aberto', 'aceito')))) THEN
    RETURN QUERY SELECT 'ja_se_ofereceu', NULL::uuid, NULL::uuid; RETURN;
  END IF;
  IF (SELECT count(*) FROM rede_convites c WHERE c.para_id = v_eu AND c.vaga_id IS NOT NULL AND c.situacao = 'aberto' AND c.quando > now()) >= 15 THEN
    RETURN QUERY SELECT 'muitos', NULL::uuid, NULL::uuid; RETURN;
  END IF;
  INSERT INTO rede_convites (de_id, para_id, vez_de, vaga_id, igreja_id, igreja_nome, culto_id, instrumento, quando, local, detalhes, valor_centavos, pede_veiculo, pede_instrumento)
    VALUES (v.autor_id, v_eu, v.autor_id, v.id, v.igreja_id, v.igreja_nome, v.culto_id, v.instrumento, v.quando, v.local, v.detalhes, p_valor, v.pede_veiculo, v.pede_instrumento)
    RETURNING id INTO v_id;
  IF p_texto <> '' THEN INSERT INTO rede_mensagens (convite_id, autor_id, texto) VALUES (v_id, v_eu, p_texto); END IF;
  RETURN QUERY SELECT 'ok', v_id, v.autor_id;
END $$;
--> statement-breakpoint
-- Trava a vaga do convite antes do aceite, para duas pessoas não ficarem com a mesma. Nulo = convite sem vaga.
CREATE FUNCTION mgb_rede_vaga_travar(p_convite uuid) RETURNS text
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT v.situacao FROM rede_vagas v WHERE v.id = (SELECT c.vaga_id FROM rede_convites c WHERE c.id = p_convite AND mgb_usuario_atual() IN (c.de_id, c.para_id)) FOR UPDATE
$$;
--> statement-breakpoint
-- Fecha a vaga e dispensa quem ainda esperava: quem abriu desistiu, ou o convite p_convite foi aceito. Devolve quem avisar.
CREATE FUNCTION mgb_rede_vaga_fechar(p_vaga uuid, p_convite uuid) RETURNS TABLE (convite_id uuid, para_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE rede_vagas v SET situacao = 'fechada' WHERE v.id = p_vaga AND (CASE WHEN p_convite IS NULL THEN v.autor_id = mgb_usuario_atual()
    ELSE EXISTS (SELECT 1 FROM rede_convites c WHERE c.id = p_convite AND c.vaga_id = v.id AND c.situacao = 'aceito' AND c.de_id = v.autor_id AND mgb_usuario_atual() IN (c.de_id, c.para_id)) END);
  IF NOT FOUND THEN RETURN; END IF;
  RETURN QUERY UPDATE rede_convites c SET situacao = 'recusado', vez_de = NULL, respondido_em = now(), motivo = CASE WHEN p_convite IS NULL THEN 'A vaga foi fechada.' ELSE 'A vaga foi preenchida.' END
    WHERE c.vaga_id = p_vaga AND c.situacao = 'aberto' AND c.quando > now() RETURNING c.id, c.para_id;
END $$;
--> statement-breakpoint
-- Quem é a pessoa que se ofereceu, para quem abriu a vaga decidir. Sem contato nem lugar.
CREATE FUNCTION mgb_rede_perfil_do_convite(p_convite uuid)
RETURNS TABLE (sobre text, instrumentos text[], cidade_id integer, veiculo boolean, instrumento_proprio boolean, video text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT p.sobre, p.instrumentos::text[], p.cidade_id, p.veiculo, p.instrumento_proprio, p.video FROM rede_convites c JOIN rede_perfis p ON p.usuario_id = c.para_id
   WHERE c.id = p_convite AND c.de_id = mgb_usuario_atual() AND (c.vaga_id IS NOT NULL OR p.visivel) AND NOT mgb_rede_bloqueio_com(c.para_id)
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION mgb_rede_existe(p_outro uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM rede_perfis p WHERE p.usuario_id = p_outro AND p.visivel)
    OR EXISTS (SELECT 1 FROM rede_vagas v WHERE v.autor_id = p_outro AND v.situacao = 'aberta' AND v.quando > now())
    OR EXISTS (SELECT 1 FROM rede_convites c WHERE p_outro IN (c.de_id, c.para_id) AND mgb_usuario_atual() IN (c.de_id, c.para_id))
    OR EXISTS (SELECT 1 FROM rede_bloqueios b WHERE b.usuario_id = mgb_usuario_atual() AND b.bloqueado_id = p_outro)
$$;
--> statement-breakpoint
-- Iguais às anteriores, e a vaga do encontro acompanha: fecha se ele foi cancelado, muda se a data ou o local mudou.
CREATE OR REPLACE FUNCTION mgb_rede_cancelar(p_culto uuid, p_escala uuid) RETURNS TABLE (convite_id uuid, para_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT coalesce(mgb_na_lideranca(), false) THEN RETURN; END IF;
  UPDATE rede_vagas v SET situacao = 'fechada' WHERE v.culto_id = p_culto AND v.igreja_id = mgb_igreja_atual();
  -- Sai da escala antes de o encontro ir para a lixeira: se ele voltar, a pessoa precisa ser chamada de novo.
  DELETE FROM escalas e USING rede_convites c WHERE p_culto IS NOT NULL AND c.culto_id = p_culto AND e.id = c.escala_id
    AND c.igreja_id = mgb_igreja_atual() AND e.igreja_id = mgb_igreja_atual() AND c.quando > now();
  RETURN QUERY UPDATE rede_convites c SET situacao = 'cancelado', vez_de = NULL, respondido_em = now(), motivo = 'A igreja mudou os planos.'
    WHERE c.igreja_id = mgb_igreja_atual() AND c.situacao IN ('aberto', 'aceito') AND c.quando > now() AND (c.culto_id = p_culto OR c.escala_id = p_escala)
    RETURNING c.id, c.para_id;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION mgb_rede_mudar(p_culto uuid, p_quando timestamptz, p_local text) RETURNS TABLE (convite_id uuid, para_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT coalesce(mgb_na_lideranca(), false) THEN RETURN; END IF;
  UPDATE rede_vagas v SET quando = p_quando, local = coalesce(p_local, v.local) WHERE v.culto_id = p_culto AND v.igreja_id = mgb_igreja_atual() AND v.quando > now();
  RETURN QUERY UPDATE rede_convites c SET quando = p_quando, local = coalesce(p_local, c.local)
    WHERE c.igreja_id = mgb_igreja_atual() AND c.culto_id = p_culto AND c.situacao IN ('aberto', 'aceito') AND c.quando > now()
    RETURNING c.id, c.para_id;
END $$;
--> statement-breakpoint
-- Denunciar pela vaga: confere que ela é da pessoa e leva o texto dela. O resto é a função da 0102.
CREATE FUNCTION mgb_rede_denunciar_vaga(p_vaga uuid, p_motivo text, p_texto text) RETURNS uuid[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v rede_vagas%ROWTYPE;
BEGIN
  SELECT * INTO v FROM rede_vagas x WHERE x.id = p_vaga AND x.autor_id <> mgb_usuario_atual();
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO rede_denuncias (denunciante_id, sobre_id, motivo, texto, perfil, conversa) VALUES (mgb_usuario_atual(), v.autor_id, p_motivo, left(p_texto, 500),
    coalesce((SELECT p.sobre FROM rede_perfis p WHERE p.usuario_id = v.autor_id), ''), jsonb_build_array(jsonb_build_object('doDenunciado', true, 'texto', 'Vaga aberta: ' || v.detalhes)));
  RETURN ARRAY(SELECT r.usuario_id FROM revisores r);
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_rede_km(double precision, double precision, double precision, double precision),
  mgb_rede_vagas(boolean, uuid, double precision, double precision, integer, instrumento, text, integer, integer), mgb_rede_vaga_para_quem(uuid), mgb_rede_oferecer(uuid, integer, text),
  mgb_rede_vaga_travar(uuid), mgb_rede_vaga_fechar(uuid, uuid), mgb_rede_perfil_do_convite(uuid), mgb_rede_denunciar_vaga(uuid, text, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_rede_vagas(boolean, uuid, double precision, double precision, integer, instrumento, text, integer, integer), mgb_rede_vaga_para_quem(uuid),
  mgb_rede_oferecer(uuid, integer, text), mgb_rede_vaga_travar(uuid), mgb_rede_vaga_fechar(uuid, uuid), mgb_rede_perfil_do_convite(uuid), mgb_rede_denunciar_vaga(uuid, text, text) TO mgb_app;
