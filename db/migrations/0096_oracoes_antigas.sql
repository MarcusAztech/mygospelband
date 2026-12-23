CREATE INDEX "pedidos_oracao_criado_em_idx" ON "pedidos_oracao" USING btree ("criado_em");--> statement-breakpoint
-- Escrito à mão. Pedido de oração pode falar de saúde e fé: passados os dias em que aparece na lista, é apagado de verdade
-- (os "orei" vão junto). Roda na API como função porque a mgb_app só enxerga a igreja do pedido.
CREATE FUNCTION mgb_apagar_oracoes_antigas(p_dias integer) RETURNS integer
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n integer;
BEGIN
  IF p_dias IS NULL OR p_dias < 30 THEN RAISE EXCEPTION 'prazo curto demais'; END IF;
  DELETE FROM pedidos_oracao WHERE criado_em <= now() - make_interval(days => p_dias);
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_apagar_oracoes_antigas(integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_apagar_oracoes_antigas(integer) TO mgb_app;
