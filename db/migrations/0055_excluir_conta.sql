-- Excluir a própria conta (exigência das lojas e da LGPD). Escrito à mão: o app não tem permissão de apagar usuários nem igrejas.
-- Quem manda é sempre mgb_usuario_atual(): não existe parâmetro com o id de outra pessoa.

-- As igrejas em que a pessoa é a única da liderança. sozinho = ninguém mais participa, então a igreja sai junto com a conta.
CREATE FUNCTION mgb_exclusao_previa() RETURNS TABLE (igreja_id uuid, nome text, sozinho boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT i.id, i.nome, NOT EXISTS (SELECT 1 FROM membros o WHERE o.igreja_id = i.id AND o.usuario_id <> m.usuario_id)
    FROM membros m JOIN igrejas i ON i.id = m.igreja_id
   WHERE m.usuario_id = mgb_usuario_atual()
     AND (NOT EXISTS (SELECT 1 FROM membros o WHERE o.igreja_id = i.id AND o.usuario_id <> m.usuario_id)
       OR (m.papel IN ('lider', 'admin')
           AND NOT EXISTS (SELECT 1 FROM membros o WHERE o.igreja_id = i.id AND o.usuario_id <> m.usuario_id AND o.papel IN ('lider', 'admin'))))
   ORDER BY i.nome
$$;
--> statement-breakpoint
-- Apaga a conta e tudo que é só da pessoa. Falso = alguma igreja com outras pessoas ficaria sem liderança; nada é apagado.
CREATE FUNCTION mgb_excluir_conta() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_usuario uuid := mgb_usuario_atual();
  v_nome text;
  v_email text;
  v_membros uuid[];
  v_igrejas uuid[];
  v_apagar uuid[];
BEGIN
  SELECT u.nome, u.email INTO v_nome, v_email FROM usuarios u WHERE u.id = v_usuario FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'sem usuário no contexto'; END IF;
  -- Trava as igrejas e quem participa delas: ninguém entra nem deixa a liderança no meio da conta.
  PERFORM 1 FROM igrejas i WHERE i.id IN (SELECT m.igreja_id FROM membros m WHERE m.usuario_id = v_usuario) ORDER BY i.id FOR UPDATE;
  PERFORM 1 FROM membros o WHERE o.igreja_id IN (SELECT m.igreja_id FROM membros m WHERE m.usuario_id = v_usuario) ORDER BY o.id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM mgb_exclusao_previa() p WHERE NOT p.sozinho) THEN RETURN false; END IF;

  SELECT coalesce(array_agg(p.igreja_id), '{}') INTO v_apagar FROM mgb_exclusao_previa() p WHERE p.sozinho;
  SELECT coalesce(array_agg(m.id), '{}'), coalesce(array_agg(m.igreja_id), '{}') INTO v_membros, v_igrejas FROM membros m WHERE m.usuario_id = v_usuario;

  -- O histórico da igreja fica, sem o nome da pessoa.
  UPDATE auditoria a SET depois = a.depois - 'nome'
   WHERE a.entidade = 'membros' AND a.depois ? 'nome'
     AND (a.usuario_id = v_usuario AND a.acao = 'sair' OR a.entidade_id = ANY (v_membros));
  UPDATE auditoria a SET depois = a.depois - 'quem'
   WHERE a.acao = 'presenca' AND a.entidade_id IN (SELECT e.id FROM escalas e WHERE e.membro_id = ANY (v_membros));
  UPDATE auditoria a SET depois = a.depois - 'de'
   WHERE a.acao = 'assumir_troca' AND a.igreja_id = ANY (v_igrejas) AND a.depois ->> 'de' = v_nome;

  -- repertorio_itens segura a música (RESTRICT): sai antes da igreja.
  DELETE FROM repertorio_itens r WHERE r.igreja_id = ANY (v_apagar);
  DELETE FROM igrejas i WHERE i.id = ANY (v_apagar);
  DELETE FROM codigos_login c WHERE lower(c.email) = lower(v_email);
  DELETE FROM usuarios u WHERE u.id = v_usuario;
  RETURN true;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_exclusao_previa(), mgb_excluir_conta() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_exclusao_previa(), mgb_excluir_conta() TO mgb_app;
