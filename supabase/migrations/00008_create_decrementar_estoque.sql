
CREATE OR REPLACE FUNCTION decrementar_estoque(p_id uuid, qtd numeric)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE produtos
  SET estoque = GREATEST(estoque - qtd, 0), updated_at = now()
  WHERE id = p_id;
END;
$$;
