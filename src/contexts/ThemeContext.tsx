import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type ThemeMode = 'light' | 'dark';
export type ThemePalette =
  | 'laranja'
  | 'azul'
  | 'verde'
  | 'roxo'
  | 'vermelho'
  | 'rosa'
  | 'ambar'
  | 'grafite';

export interface PaletaOpcao {
  id: ThemePalette;
  nome: string;
  descricao: string;
  cor: string;
  corEscura: string;
}

export const PALETAS: PaletaOpcao[] = [
  { id: 'laranja', nome: 'Laranja', descricao: 'Padrão do sistema', cor: '#f97316', corEscura: '#fb923c' },
  { id: 'azul', nome: 'Azul', descricao: 'Corporativo e confiável', cor: '#2563eb', corEscura: '#3b82f6' },
  { id: 'verde', nome: 'Verde', descricao: 'Fresco e natural', cor: '#059669', corEscura: '#10b981' },
  { id: 'roxo', nome: 'Roxo', descricao: 'Moderno e criativo', cor: '#7c3aed', corEscura: '#8b5cf6' },
  { id: 'vermelho', nome: 'Vermelho', descricao: 'Energético e marcante', cor: '#dc2626', corEscura: '#ef4444' },
  { id: 'rosa', nome: 'Rosa', descricao: 'Suave e acolhedor', cor: '#db2777', corEscura: '#ec4899' },
  { id: 'ambar', nome: 'Âmbar', descricao: 'Quente e dourado', cor: '#d97706', corEscura: '#f59e0b' },
  { id: 'grafite', nome: 'Grafite', descricao: 'Neutro e discreto', cor: '#334155', corEscura: '#94a3b8' },
];

const STORAGE_MODE = 'pdv-theme-mode';
const STORAGE_PALETTE = 'pdv-theme-palette';

interface ThemeContextType {
  mode: ThemeMode;
  palette: ThemePalette;
  setMode: (mode: ThemeMode) => void;
  setPalette: (palette: ThemePalette) => void;
  toggleMode: () => void;
  resetTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function lerModoSalvo(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  return window.localStorage.getItem(STORAGE_MODE) === 'dark' ? 'dark' : 'light';
}

function lerPaletaSalva(): ThemePalette {
  if (typeof window === 'undefined') return 'laranja';
  const salvo = window.localStorage.getItem(STORAGE_PALETTE) as ThemePalette | null;
  return PALETAS.some((p) => p.id === salvo) ? (salvo as ThemePalette) : 'laranja';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(lerModoSalvo);
  const [palette, setPaletteState] = useState<ThemePalette>(lerPaletaSalva);

  // useLayoutEffect aplica o tema antes da pintura, evitando "flash" de tema errado
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', mode === 'dark');
    root.setAttribute('data-palette', palette);
    root.style.colorScheme = mode;
    window.localStorage.setItem(STORAGE_MODE, mode);
    window.localStorage.setItem(STORAGE_PALETTE, palette);

    // Atualiza a cor da barra do navegador/PWA conforme o tema ativo
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const opcao = PALETAS.find((p) => p.id === palette);
      metaTheme.setAttribute('content', mode === 'dark' ? '#0f172a' : opcao?.cor ?? '#c4703a');
    }
  }, [mode, palette]);

  const setMode = useCallback((novo: ThemeMode) => setModeState(novo), []);
  const setPalette = useCallback((nova: ThemePalette) => setPaletteState(nova), []);
  const toggleMode = useCallback(
    () => setModeState((atual) => (atual === 'dark' ? 'light' : 'dark')),
    []
  );
  const resetTheme = useCallback(() => {
    setModeState('light');
    setPaletteState('laranja');
  }, []);

  const value = useMemo(
    () => ({ mode, palette, setMode, setPalette, toggleMode, resetTheme }),
    [mode, palette, setMode, setPalette, toggleMode, resetTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme deve ser usado dentro de um ThemeProvider');
  }
  return context;
}
