import { fileURLToPath, URL } from 'node:url';

import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueDevTools from 'vite-plugin-vue-devtools';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
    base: '/',
    plugins: [
        vue(),
        vueDevTools(),
        tailwindcss()
    ],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url))
        }
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes('node_modules')) {
                        if (id.includes('vue3-emoji-picker')) return undefined;
                        if (id.includes('@supabase')) return 'vendor-supabase';
                        if (id.includes('@lucide/vue')) return 'vendor-icons';
                        if (
                            id.includes('/vue/') ||
                            id.includes('\\vue\\') ||
                            id.includes('@vue/') ||
                            id.includes('@vue\\') ||
                            id.includes('vue-router')
                        ) {
                            return 'vendor-vue';
                        }
                    }
                }
            }
        }
    }
});
