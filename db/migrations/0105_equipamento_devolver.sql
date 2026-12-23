ALTER TABLE "ministerio_equipamentos" ADD COLUMN "devolver_ate" date;--> statement-breakpoint
-- Escrito à mão: a data de devolver só existe enquanto está emprestado; avisar defeito limpa a data.
ALTER TABLE ministerio_equipamentos ADD CONSTRAINT ministerio_equipamentos_devolver CHECK (devolver_ate IS NULL OR estado = 'emprestado');
--> statement-breakpoint
GRANT UPDATE (devolver_ate) ON ministerio_equipamentos TO mgb_app;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION mgb_avisar_defeito(p_equipamento uuid, p_nota text) RETURNS boolean
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_ministerio uuid;
BEGIN
  SELECT ministerio_id INTO v_ministerio FROM ministerio_equipamentos WHERE id = p_equipamento AND igreja_id = mgb_igreja_atual();
  IF v_ministerio IS NULL OR NOT (mgb_na_conversa(v_ministerio) OR mgb_lidera_ministerio(v_ministerio)) THEN RETURN false; END IF;
  UPDATE ministerio_equipamentos SET estado = 'defeito', nota = left(p_nota, 200), devolver_ate = NULL, alterado_por = mgb_usuario_atual()
    WHERE id = p_equipamento;
  RETURN true;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION mgb_avisar_defeito(uuid, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION mgb_avisar_defeito(uuid, text) TO mgb_app;
