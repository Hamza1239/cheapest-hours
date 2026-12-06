import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Energy-Charts does not allow cross-origin browser requests, so the app
// calls /api/prices: proxied here in dev, a Vercel function in production.
export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: {
      '/api/prices': {
        target: 'https://api.energy-charts.info',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/prices/, '/price'),
      },
    },
  },
})
