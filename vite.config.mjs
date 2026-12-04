import {defineConfig} from 'vite';
export default defineConfig({build:{rollupOptions:{input:{preview:'index.html',live:'live.html'}}}});
