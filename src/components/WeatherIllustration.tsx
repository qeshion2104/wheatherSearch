import sun from '../assets/sun.png'
import cloud from '../assets/cloud.png'
import styles from './WeatherIllustration.module.css'

export default function WeatherIllustration({ condition = 'Clear' }: { condition?: string }) {
  const image = condition === 'Clear' || condition === 'Clouds' ? sun : cloud
  return <img className={styles.illustration} src={image} alt="" />
}
