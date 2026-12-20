-- Criar igreja e entrar por convite. Escrita à mão (drizzle-kit generate --custom).
-- Quem cria ou aceita ainda não é membro, então o RLS não deixaria gravar: por isso estas duas
-- ações passam por funções SECURITY DEFINER, que usam o usuário do contexto (app.usuario_id).

-- Cria a igreja, o ministério "Louvor" e a pessoa como líder. Devolve o id da igreja.
CREATE FUNCTION mgb_criar_igreja(p_nome text, p_subdominio text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_usuario uuid := mgb_usuario_atual();
  v_igreja uuid;
  v_ministerio uuid;
BEGIN
  IF v_usuario IS NULL THEN
    RAISE EXCEPTION 'sem usuário no contexto' USING ERRCODE = '42501';
  END IF;
  INSERT INTO igrejas (nome, subdominio) VALUES (p_nome, p_subdominio) RETURNING id INTO v_igreja;
  INSERT INTO ministerios (igreja_id, nome, lider_id) VALUES (v_igreja, 'Louvor', v_usuario) RETURNING id INTO v_ministerio;
  INSERT INTO membros (igreja_id, usuario_id, ministerio_id, papel) VALUES (v_igreja, v_usuario, v_ministerio, 'lider');
  INSERT INTO auditoria (igreja_id, usuario_id, acao, entidade, entidade_id, depois, via)
  VALUES (v_igreja, v_usuario, 'criar', 'igrejas', v_igreja, jsonb_build_object('nome', p_nome), 'api');
  RETURN v_igreja;
END;
$$;
--> statement-breakpoint

-- Entra na igreja do convite (vale até vencer, pode ser usado por várias pessoas do grupo).
-- Devolve o id da igreja, ou null se o código não existe ou venceu.
CREATE FUNCTION mgb_aceitar_convite(p_codigo text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_usuario uuid := mgb_usuario_atual();
  v_convite convites%ROWTYPE;
  v_ministerio uuid;
BEGIN
  IF v_usuario IS NULL THEN
    RAISE EXCEPTION 'sem usuário no contexto' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_convite FROM convites WHERE upper(codigo) = upper(p_codigo) AND expira_em > now();
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT id INTO v_ministerio FROM ministerios WHERE igreja_id = v_convite.igreja_id ORDER BY criado_em LIMIT 1;
  INSERT INTO membros (igreja_id, usuario_id, ministerio_id, papel)
  VALUES (v_convite.igreja_id, v_usuario, v_ministerio, v_convite.papel)
  ON CONFLICT (igreja_id, usuario_id) DO NOTHING;
  IF FOUND THEN
    INSERT INTO auditoria (igreja_id, usuario_id, acao, entidade, entidade_id, depois, via)
    VALUES (v_convite.igreja_id, v_usuario, 'aceitar_convite', 'membros', v_usuario,
            jsonb_build_object('papel', v_convite.papel), 'api');
  END IF;
  RETURN v_convite.igreja_id;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION mgb_criar_igreja(text, text) FROM PUBLIC;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION mgb_aceitar_convite(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_criar_igreja(text, text) TO mgb_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_aceitar_convite(text) TO mgb_app;
