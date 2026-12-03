import { defineConfig } from "vite";
import { miaodaDevPlugin } from "miaoda-sc-plugin";
import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);

// Resolve actual physical React paths to prevent rolldown-vite dual-instance issues
const reactDir = path.dirname(require.resolve("react"));
const reactDomDir = path.dirname(require.resolve("react-dom"));

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    miaodaDevPlugin(),
    svgr({
      svgrOptions: {
        icon: true,
        exportType: "named",
        namedExport: "ReactComponent",
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Force all imports (including CJS require() from node_modules) to the same
      // physical React package — prevents the rolldown-vite dual-instance dispatcher issue
      "react": reactDir,
      "react-dom": reactDomDir,
    },
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    force: true,
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      '@supabase/supabase-js',
    ],
  },
});
