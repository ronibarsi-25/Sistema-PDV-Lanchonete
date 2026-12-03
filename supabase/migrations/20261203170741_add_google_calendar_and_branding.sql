-- Vínculo de sincronização com o Google Calendar
ALTER TABLE public.reservas_mesa ADD COLUMN google_event_id text;
ALTER TABLE public.agendamentos_lavajato ADD COLUMN google_event_id text;

-- View pública de branding (necessária para exibir o logotipo na tela de login)
CREATE VIEW public.empresa_publica AS
SELECT id, nome_fantasia, logo_url, updated_at
FROM public.empresa_config;

GRANT SELECT ON public.empresa_publica TO anon, authenticated;

-- Políticas de Storage para o bucket de identidade visual da empresa
CREATE POLICY "empresa_assets_public_read" ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'empresa-assets');

CREATE POLICY "empresa_assets_authenticated_insert" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'empresa-assets');

CREATE POLICY "empresa_assets_authenticated_update" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'empresa-assets') WITH CHECK (bucket_id = 'empresa-assets');

CREATE POLICY "empresa_assets_authenticated_delete" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'empresa-assets');
