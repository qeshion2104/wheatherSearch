import styles from './WeatherIcon.module.css'

const paths = {
  star: <path d="m12 2 3.05 6.35 7 .95-5.1 4.9 1.25 6.95L12 17.8l-6.2 3.35 1.25-6.95-5.1-4.9 7-.95Z" />,
  history: <><path d="M3 11a9 9 0 1 1 2.4 7M3 5v6h6" /><path d="M12 7v5l3 2" /></>,
  pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6.8" /><path d="m16 16 5 5" /></>,
  delete: <path fill="currentColor" stroke="none" d="M8.8 3h6.4l1.2 1.8H21V7H3V4.8h4.6zM5 9h14l-1.6 11a1.6 1.6 0 0 1-1.6 1.4H8.2A1.6 1.6 0 0 1 6.6 20z" />,
  clear: <path d="M6 6l12 12M6 18 18 6" />,
  moon: <path d="M20.9 13A9 9 0 0 1 11 3a9 9 0 1 0 9.9 10Z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>,
}

export default function WeatherIcon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className={styles.icon} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  )
}
