export const LICENSE_STORAGE_KEY = 'app_license_key';
export const LICENSE_EXPIRES_KEY = 'app_license_expires';

const DEVICE_ID_STORAGE_KEY = 'app_device_id';
const REQUEST_TIMEOUT_MS = 12_000;

/**
 * URL do servidor de licenças.
 * Substitua pelo endereço real ou defina VITE_LICENSE_API_URL no arquivo .env.
 */
export const LICENSE_API_URL =
  (import.meta.env.VITE_LICENSE_API_URL as string | undefined)?.trim() ||
  'https://SEUSITE.COM.BR/validar.php';

export interface LicenseApiResponse {
  valido: boolean;
  mensagem?: string;
  expira_em?: string;
}

export type LicenseFailureReason = 'invalid' | 'network' | 'server' | 'hardware';

export type LicenseResult =
  | { ok: true; expiresAt: string; offline: boolean }
  | { ok: false; message: string; reason: LicenseFailureReason };

class LicenseServerError extends Error {}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatLicenseDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function parseLicenseDate(value?: string | null): Date | null {
  if (!value) return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(value.trim());
  if (!match) return null;

  const [, year, month, day, hour, minute, second] = match;
  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second)
  );

  return Number.isNaN(date.getTime()) ? null : date;
}

export function isLicenseExpiryValid(value?: string | null): boolean {
  const date = parseLicenseDate(value);
  return date !== null && date.getTime() > Date.now();
}

export function getSavedLicense(): { key: string | null; expires: string | null } {
  try {
    return {
      key: localStorage.getItem(LICENSE_STORAGE_KEY),
      expires: localStorage.getItem(LICENSE_EXPIRES_KEY),
    };
  } catch {
    return { key: null, expires: null };
  }
}

export function saveLicense(key: string, expiresAt: string): void {
  try {
    localStorage.setItem(LICENSE_STORAGE_KEY, key);
    localStorage.setItem(LICENSE_EXPIRES_KEY, expiresAt);
  } catch {
    // Armazenamento indisponível: a licença vale apenas para esta sessão.
  }
}

export function clearLicense(): void {
  try {
    localStorage.removeItem(LICENSE_STORAGE_KEY);
    localStorage.removeItem(LICENSE_EXPIRES_KEY);
  } catch {
    // Nada a fazer se o armazenamento estiver bloqueado.
  }
}

export async function getHardwareId(): Promise<string> {
  if (typeof window !== 'undefined' && window.electronAPI?.getMachineId) {
    return window.electronAPI.getMachineId();
  }

  // Fallback para execução no navegador (pré-visualização/desenvolvimento).
  try {
    const saved = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (saved) return saved;

    const random =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    const id = `WEB-${random}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
    return id;
  } catch {
    return `WEB-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

async function requestLicense(serial: string, hwid: string): Promise<LicenseApiResponse> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(LICENSE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ serial, hwid }),
      signal: controller.signal,
    });

    const raw = await response.text();
    let data: LicenseApiResponse | null = null;

    try {
      data = raw ? (JSON.parse(raw) as LicenseApiResponse) : null;
    } catch {
      data = null;
    }

    if (!response.ok) {
      if (data && data.valido === false) {
        return data;
      }

      throw new LicenseServerError(
        data?.mensagem || `O servidor de licenças respondeu com erro ${response.status}.`
      );
    }

    if (!data || typeof data.valido !== 'boolean') {
      throw new LicenseServerError('Resposta inválida do servidor de licenças.');
    }

    return data;
  } finally {
    window.clearTimeout(timeout);
  }
}

function resolveExpiry(data: LicenseApiResponse): string {
  if (data.expira_em && parseLicenseDate(data.expira_em)) {
    return data.expira_em;
  }

  const oneYear = new Date();
  oneYear.setFullYear(oneYear.getFullYear() + 1);
  return formatLicenseDate(oneYear);
}

export async function validateLicense(serial: string, hwid: string): Promise<LicenseResult> {
  try {
    const data = await requestLicense(serial, hwid);

    if (data.valido) {
      const expiresAt = resolveExpiry(data);
      saveLicense(serial, expiresAt);
      return { ok: true, expiresAt, offline: false };
    }

    clearLicense();
    return {
      ok: false,
      message: data.mensagem || 'Licença inválida ou expirada.',
      reason: 'invalid',
    };
  } catch (error) {
    const saved = getSavedLicense();

    // Falha de rede, timeout ou servidor indisponível: usa a tolerância offline.
    if (isLicenseExpiryValid(saved.expires)) {
      return { ok: true, expiresAt: saved.expires as string, offline: true };
    }

    if (error instanceof LicenseServerError) {
      return { ok: false, message: error.message, reason: 'server' };
    }

    return {
      ok: false,
      message:
        'Sem conexão com a internet e a licença não pôde ser confirmada. Conecte-se para validar o sistema.',
      reason: 'network',
    };
  }
}

export async function activateLicense(serial: string, hwid: string): Promise<LicenseResult> {
  try {
    const data = await requestLicense(serial, hwid);

    if (data.valido) {
      const expiresAt = resolveExpiry(data);
      saveLicense(serial, expiresAt);
      return { ok: true, expiresAt, offline: false };
    }

    return {
      ok: false,
      message: data.mensagem || 'Chave serial inválida ou expirada.',
      reason: 'invalid',
    };
  } catch (error) {
    if (error instanceof LicenseServerError) {
      return { ok: false, message: error.message, reason: 'server' };
    }

    return {
      ok: false,
      message:
        'Não foi possível conectar ao servidor de licenças. Verifique sua internet e tente novamente.',
      reason: 'network',
    };
  }
}
