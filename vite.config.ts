import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { trackResolverPlugin } from './server/trackResolverPlugin';

export default defineConfig({
  plugins: [react(), tailwindcss(), trackResolverPlugin()],
});
