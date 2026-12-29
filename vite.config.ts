import postcssGlobalData from '@csstools/postcss-global-data'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import postcssCustomMedia from 'postcss-custom-media'
import { weatherApi } from './server/weatherApi.ts'

function weatherPlugin(mode: string): Plugin {
  const { OPENWEATHER_API_KEY } = loadEnv(mode, '.', 'OPENWEATHER_API_KEY')
  const handler = weatherApi(OPENWEATHER_API_KEY?.trim() ?? '', { kind: 'vite' })
  return {
    name: 'weather-api',
    configureServer(server) {
      server.middlewares.use('/api/weather', handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/weather', handler)
    },
  }
}

export default defineConfig(({ mode }) => ({
  define: {
    'import.meta.env.VERCEL_BUILD': JSON.stringify(process.env.VERCEL === '1'),
  },
  plugins: [react(), weatherPlugin(mode)],
  css: {
    postcss: {
      plugins: [
        postcssGlobalData({ files: ['./src/theme.css'] }),
        postcssCustomMedia(),
      ],
    },
  },
}))
