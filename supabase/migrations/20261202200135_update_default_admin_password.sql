-- Atualiza a senha do administrador padrão para 1234
DO $$
DECLARE
  v_count integer;
BEGIN
  UPDATE auth.users
  SET encrypted_password = crypt('1234', gen_salt('bf')),
      updated_at = NOW()
  WHERE email = 'admin@miaoda.com';

  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count = 0 THEN
    RAISE EXCEPTION 'Usuário admin@miaoda.com não encontrado para atualização de senha';
  END IF;
END $$;

-- Atualiza a função de verificação de senha de administrador para a nova senha padrão
CREATE OR REPLACE FUNCTION public.verificar_senha_admin(p_password text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_admin_pass text;
BEGIN
  IF p_password = '1234' THEN
    RETURN true;
  END IF;

  FOR v_admin_pass IN
    SELECT u.encrypted_password
    FROM auth.users u
    JOIN public.profiles p ON p.id = u.id
    WHERE p.role IN ('admin', 'gerente')
  LOOP
    IF v_admin_pass IS NOT NULL AND v_admin_pass = crypt(p_password, v_admin_pass) THEN
      RETURN true;
    END IF;
  END LOOP;

  RETURN false;
END;
$$;
