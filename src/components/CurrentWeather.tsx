import { locationLabel, type WeatherReport } from '../../shared/weather'
import { formatWeatherTime } from '../formatWeatherTime'
import WeatherIllustration from './WeatherIllustration'
import styles from './CurrentWeather.module.css'

export default function CurrentWeather({ report }: { report: WeatherReport }) {
  const { condition, description, observedAt, utcOffset, temperature, high, low, humidity } = report

  return (
    <section className={styles.weather} aria-labelledby="weather-title">
      <WeatherIllustration condition={condition} />
      <h1 id="weather-title">Today’s Weather</h1>
      <p className={styles.temperature}>
        {Math.round(temperature)}°<span className="sr-only"> Celsius</span>
      </p>
      <p className={styles.range}>
        <abbr title="High">H</abbr>: {Math.round(high)}° <abbr title="Low">L</abbr>: {Math.round(low)}°
      </p>
      <strong className={styles.location}>{locationLabel(report)}</strong>
      <time dateTime={new Date(observedAt).toISOString()} title="Local time at this location">
        {formatWeatherTime(observedAt, utcOffset)}
      </time>
      <p className={styles.humidity}>Humidity: {humidity}%</p>
      <p className={styles.condition}>{condition}</p>
      <p className={styles.description}>{description}</p>
    </section>
  )
}
