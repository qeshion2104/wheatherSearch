import { checkBotId } from 'botid/server'
import { weatherApi } from '../server/weatherApi.ts'
import { productionOrigin } from '../server/weatherAccess.ts'

const preview = process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL

export default weatherApi(process.env.OPENWEATHER_API_KEY?.trim() ?? '', {
  kind: 'vercel',
  origin: preview ? `https://${preview}` : productionOrigin,
  verifyBot: () => checkBotId({
    advancedOptions: { checkLevel: 'basic' },
    developmentOptions: { isDevelopment: false },
  }),
})
