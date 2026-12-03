import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { supabase } from '@/db/supabase';
import { EMPRESA_BRANDING_EVENT } from '@/hooks/useEmpresaBranding';

const BUCKET = 'empresa-assets';
const MAX_RAW_BYTES = 10 * 1024 * 1024;
const MAX_FINAL_BYTES = 1024 * 1024;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

async function compressToWebp(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const maxDimension = 1080;
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Não foi possível processar a imagem.');
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  let quality = 0.8;
  let blob: Blob | null = null;
  for (let attempt = 0; attempt < 7; attempt += 1) {
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
    if (blob && blob.size <= MAX_FINAL_BYTES) break;
    quality = Math.max(0.3, quality - 0.1);
  }

  if (!blob) throw new Error('Não foi possível comprimir a imagem.');
  if (blob.size > MAX_FINAL_BYTES) {
    throw new Error('A imagem continua acima de 1 MB após a compressão. Tente outra imagem.');
  }
  return blob;
}

async function uploadWithProgress(
  blob: Blob,
  path: string,
  onProgress: (value: number) => void
): Promise<void> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('Sessão expirada. Faça login novamente.');

  const baseUrl = import.meta.env.VITE_SUPABASE_URL as string;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${baseUrl}/storage/v1/object/${BUCKET}/${path}`);
    xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
    xhr.setRequestHeader('apikey', anonKey);
    xhr.setRequestHeader('x-upsert', 'true');
    xhr.setRequestHeader('Content-Type', blob.type || 'image/webp');
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Falha no upload (${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error('Falha de rede durante o upload.'));
    xhr.send(blob);
  });
}

interface LogoUploaderProps {
  logoUrl: string | null;
  configId: string | null;
  nomeFantasia?: string | null;
  onUpdated: (url: string | null) => void;
}

export function LogoUploader({ logoUrl, configId, nomeFantasia, onUpdated }: LogoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<'idle' | 'compressing' | 'uploading'>('idle');

  const persist = async (url: string | null) => {
    if (!configId) throw new Error('Configuração da empresa não carregada. Recarregue a página.');
    const { error } = await supabase
      .from('empresa_config')
      .update({ logo_url: url, updated_at: new Date().toISOString() })
      .eq('id', configId);
    if (error) throw new Error('Não foi possível salvar o logotipo.');
  };

  const handleFile = async (file: File) => {
    if (!ACCEPTED.includes(file.type)) {
      toast.error('Formato não suportado. Use JPEG, PNG, WEBP, GIF ou AVIF.');
      return;
    }
    if (file.size > MAX_RAW_BYTES) {
      toast.error('Imagem muito grande. Envie um arquivo de até 10 MB.');
      return;
    }

    setUploading(true);
    setProgress(0);
    try {
      let blob: Blob = file;
      let compressed = false;

      if (file.size > MAX_FINAL_BYTES || file.type !== 'image/webp') {
        setStage('compressing');
        blob = await compressToWebp(file);
        compressed = true;
      }

      setStage('uploading');
      const path = `logo/logo-${Date.now()}.webp`;
      await uploadWithProgress(blob, path, setProgress);

      const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
      await persist(data.publicUrl);
      onUpdated(data.publicUrl);
      window.dispatchEvent(new Event(EMPRESA_BRANDING_EVENT));

      const sizeKb = Math.max(1, Math.round(blob.size / 1024));
      toast.success('Logotipo atualizado!', {
        description: compressed
          ? `Imagem comprimida automaticamente para ${sizeKb} KB (WEBP 1080p).`
          : `Arquivo enviado com ${sizeKb} KB.`,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Falha ao enviar o logotipo.');
    } finally {
      setUploading(false);
      setStage('idle');
      setProgress(0);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleRemove = async () => {
    setRemoving(true);
    try {
      await persist(null);
      onUpdated(null);
      window.dispatchEvent(new Event(EMPRESA_BRANDING_EVENT));
      toast.info('Logotipo removido. O ícone padrão voltou a ser exibido.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Falha ao remover o logotipo.');
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="flex flex-col md:flex-row md:items-center gap-4 rounded-lg border border-border bg-muted/20 p-3">
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-card">
        {logoUrl ? (
          <img
            src={logoUrl}
            alt={`Logotipo ${nomeFantasia ?? 'da empresa'}`}
            className="h-full w-full object-contain p-1"
          />
        ) : (
          <ImagePlus className="h-7 w-7 text-muted-foreground/50" />
        )}
      </div>

      <div className="flex-1 min-w-0 space-y-2">
        <div>
          <p className="text-xs font-semibold text-foreground">Logotipo da Empresa</p>
          <p className="text-[11px] text-muted-foreground leading-snug">
            Exibido no cabeçalho e na tela de login. Formatos JPEG, PNG, WEBP, GIF ou AVIF · limite de 1 MB
            com compressão automática para WEBP 1080p.
          </p>
        </div>

        {uploading && (
          <div className="space-y-1">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${stage === 'compressing' ? 15 : Math.max(5, progress)}%` }}
              />
            </div>
            <p className="text-[10px] text-muted-foreground">
              {stage === 'compressing' ? 'Otimizando imagem...' : `Enviando... ${progress}%`}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED.join(',')}
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 text-xs gap-1.5"
            disabled={uploading || removing}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            {logoUrl ? 'Substituir logotipo' : 'Enviar logotipo'}
          </Button>
          {logoUrl && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-8 text-xs gap-1.5 text-destructive hover:text-destructive"
              disabled={uploading || removing}
              onClick={handleRemove}
            >
              {removing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              Remover
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
