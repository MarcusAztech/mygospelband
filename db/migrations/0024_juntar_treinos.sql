-- Treinos e sugestões são de cada pessoa, e a RLS não deixa a liderança mexer neles.
-- Ao juntar músicas repetidas, esta função passa os dois para a música que fica, sem mostrar nada a quem juntou.
-- Quem sugeriu as duas mantém a sugestão da que fica.
CREATE FUNCTION mgb_juntar_musicas(p_fica uuid, p_repetida uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_igreja uuid := mgb_igreja_atual();
BEGIN
  IF p_fica = p_repetida
     OR NOT EXISTS (SELECT 1 FROM membros WHERE igreja_id = v_igreja AND usuario_id = mgb_usuario_atual() AND papel IN ('lider', 'admin'))
     OR NOT EXISTS (SELECT 1 FROM musicas WHERE id = p_repetida AND igreja_id = v_igreja)
     OR NOT EXISTS (SELECT 1 FROM musicas WHERE id = p_fica AND (igreja_id = v_igreja OR igreja_id IS NULL) AND retirada_em IS NULL)
  THEN RETURN false; END IF;
  UPDATE treinos_musica SET musica_id = p_fica WHERE musica_id = p_repetida AND igreja_id = v_igreja;
  UPDATE sugestoes_musica s SET musica_id = p_fica WHERE s.musica_id = p_repetida AND s.igreja_id = v_igreja
     AND NOT EXISTS (SELECT 1 FROM sugestoes_musica f WHERE f.musica_id = p_fica AND f.membro_id = s.membro_id);
  RETURN true;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_juntar_musicas(uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_juntar_musicas(uuid, uuid) TO mgb_app;
