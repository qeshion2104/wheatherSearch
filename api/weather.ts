import { weatherApi } from '../server/weatherApi.ts'

export default weatherApi(
  process.env.OPENWEATHER_API_KEY?.trim() ?? ''
)