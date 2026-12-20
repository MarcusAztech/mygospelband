-- Login por e-mail com código. Escrita à mão (drizzle-kit generate --custom).
-- codigos_login e sessoes ficam fechadas ao usuário da API (RLS sem política, sem GRANT).
-- O app só passa por estas funções, que rodam com os direitos do dono (SECURITY DEFINER)
-- e fazem uma coisa cada. A API manda só hashes: o código e o token nunca chegam ao banco.

ALTER TABLE codigos_login ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TRIGGER tocar_alterado_em BEFORE UPDATE ON codigos_login FOR EACH ROW EXECUTE FUNCTION mgb_tocar_alterado_em();
--> statement-breakpoint

-- Cria um código novo e invalida os anteriores. Devolve false se o e-mail já pediu 5 códigos na última hora.
CREATE FUNCTION mgb_login_criar_codigo(p_email text, p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF (SELECT count(*) FROM codigos_login
      WHERE lower(email) = lower(p_email) AND criado_em > now() - interval '1 hour') >= 5 THEN
    RETURN false;
  END IF;
  UPDATE codigos_login SET usado_em = now()
   WHERE lower(email) = lower(p_email) AND usado_em IS NULL;
  INSERT INTO codigos_login (email, hash, expira_em)
  VALUES (lower(p_email), p_hash, now() + interval '10 minutes');
  RETURN true;
END;
$$;
--> statement-breakpoint

-- Confere o código. Se certo: consome o código, cria a conta na primeira vez e abre uma sessão de 30 dias.
-- Se errado: conta a tentativa (o código morre na 5ª) e não devolve nada.
CREATE FUNCTION mgb_login_confirmar(p_email text, p_hash text, p_token_hash text, p_aparelho text)
RETURNS TABLE (usuario_id uuid, conta_nova boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_codigo codigos_login%ROWTYPE;
  v_usuario uuid;
  v_nova boolean := false;
BEGIN
  SELECT * INTO v_codigo FROM codigos_login
   WHERE lower(email) = lower(p_email) AND usado_em IS NULL AND expira_em > now() AND tentativas < 5
   ORDER BY criado_em DESC LIMIT 1
   FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF v_codigo.hash <> p_hash THEN
    UPDATE codigos_login SET tentativas = tentativas + 1 WHERE id = v_codigo.id;
    RETURN;
  END IF;
  UPDATE codigos_login SET usado_em = now() WHERE id = v_codigo.id;

  SELECT id INTO v_usuario FROM usuarios WHERE lower(email) = lower(p_email);
  IF v_usuario IS NULL THEN
    INSERT INTO usuarios (nome, email) VALUES (split_part(p_email, '@', 1), lower(p_email))
    RETURNING id INTO v_usuario;
    v_nova := true;
  END IF;

  INSERT INTO sessoes (usuario_id, token_hash, aparelho, expira_em)
  VALUES (v_usuario, p_token_hash, p_aparelho, now() + interval '30 days');

  usuario_id := v_usuario;
  conta_nova := v_nova;
  RETURN NEXT;
END;
$$;
--> statement-breakpoint

-- Diz de quem é a sessão (ou null se não existe ou venceu).
CREATE FUNCTION mgb_sessao_usuario(p_token_hash text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT usuario_id FROM sessoes WHERE token_hash = p_token_hash AND expira_em > now();
$$;
--> statement-breakpoint

CREATE FUNCTION mgb_sessao_encerrar(p_token_hash text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  DELETE FROM sessoes WHERE token_hash = p_token_hash;
$$;
--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION mgb_login_criar_codigo(text, text) FROM PUBLIC;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION mgb_login_confirmar(text, text, text, text) FROM PUBLIC;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION mgb_sessao_usuario(text) FROM PUBLIC;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION mgb_sessao_encerrar(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_login_criar_codigo(text, text) TO mgb_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_login_confirmar(text, text, text, text) TO mgb_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_sessao_usuario(text) TO mgb_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_sessao_encerrar(text) TO mgb_app;
