import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({plugins:[react(),VitePWA({registerType:'prompt',includeAssets:['lean.svg'],manifest:{name:'Lean — Your personal rhythm',short_name:'Lean',theme_color:'#7b2f41',background_color:'#0f0809',display:'standalone',start_url:'/?app',icons:[{src:'/lean.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}]},workbox:{globPatterns:['**/*.{js,css,html,svg,woff2}'],navigateFallback:'index.html',maximumFileSizeToCacheInBytes:4*1024*1024}})],build:{target:'es2020'},server:{port:5173,strictPort:true}});
