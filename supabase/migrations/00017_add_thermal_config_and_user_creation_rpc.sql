-- 1. Colunas de configuração de impressão térmica na tabela empresa_config
ALTER TABLE public.empresa_config 
ADD COLUMN IF NOT EXISTS largura_bobina_padrao text DEFAULT '80mm',
ADD COLUMN IF NOT EXISTS mensagem_rodape text DEFAULT 'Obrigado pela preferência! Volte sempre.',
ADD COLUMN IF NOT EXISTS imprimir_automatico boolean DEFAULT false;

-- 2. Função segura para criação de usuários/operadores pelo Administrador dentro de Configurações
CREATE OR REPLACE FUNCTION public.criar_novo_usuario_admin(
  p_username text,
  p_password text,
  p_role text DEFAULT 'caixa',
  p_email text DEFAULT NULL,
  p_phone text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_user_id uuid;
  v_email text;
  v_role public.user_role;
  v_encrypted_pw text;
BEGIN
  -- Validar parâmetros
  IF p_username IS NULL OR trim(p_username) = '' THEN
    RETURN jsonb_build_object('success', false, 'message', 'Nome de usuário não pode ser vazio.');
  END IF;

  IF p_password IS NULL OR length(p_password) < 6 THEN
    RETURN jsonb_build_object('success', false, 'message', 'A senha deve ter pelo menos 6 caracteres.');
  END IF;

  -- Formatar email se não fornecido
  IF p_email IS NULL OR trim(p_email) = '' THEN
    v_email := lower(trim(p_username)) || '@miaoda.com';
  ELSE
    v_email := lower(trim(p_email));
  END IF;

  -- Verificar se já existe perfil com este username ou email
  IF EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = lower(trim(p_username))) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Este nome de usuário já está em uso.');
  END IF;

  IF EXISTS (SELECT 1 FROM auth.users WHERE lower(email) = v_email) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Este e-mail/usuário já está cadastrado.');
  END IF;

  -- Cast de role
  BEGIN
    v_role := p_role::public.user_role;
  EXCEPTION WHEN OTHERS THEN
    v_role := 'caixa'::public.user_role;
  END;

  v_user_id := gen_random_uuid();
  v_encrypted_pw := crypt(p_password, gen_salt('bf'));

  -- Inserir em auth.users
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    v_encrypted_pw,
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('username', trim(p_username)),
    now(),
    now(),
    '',
    ''
  );

  -- Atualizar ou inserir perfil
  INSERT INTO public.profiles (id, username, email, phone, role, created_at)
  VALUES (v_user_id, trim(p_username), v_email, p_phone, v_role, now())
  ON CONFLICT (id) DO UPDATE SET
    username = EXCLUDED.username,
    email = EXCLUDED.email,
    phone = EXCLUDED.phone,
    role = EXCLUDED.role;

  RETURN jsonb_build_object(
    'success', true,
    'user_id', v_user_id,
    'username', trim(p_username),
    'role', v_role,
    'message', 'Usuário cadastrado com sucesso!'
  );
END;
$$;