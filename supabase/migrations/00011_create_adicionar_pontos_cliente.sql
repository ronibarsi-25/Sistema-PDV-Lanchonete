
CREATE OR REPLACE FUNCTION adicionar_pontos_cliente(p_cliente_id uuid, p_pontos numeric)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE clientes
  SET pontos = pontos + p_pontos,
      pontos_acumulados = pontos_acumulados + p_pontos,
      updated_at = now()
  WHERE id = p_cliente_id;
END;
$$;
