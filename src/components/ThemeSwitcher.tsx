import { useLayoutEffect, useState } from 'react'
import { readStorage, writeStorage } from '../storage/browserStorage'
import WeatherIcon from './WeatherIcon'
import styles from './ThemeSwitcher.module.css'

const storageKey = 'weather.theme.v1'

function initialTheme() {
  const saved = readStorage(storageKey)
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export default function ThemeSwitcher() {
  const [theme, setTheme] = useState(initialTheme)
  const isDark = theme === 'dark'

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  function handleToggle() {
    const next = isDark ? 'light' : 'dark'
    setTheme(next)
    writeStorage(storageKey, next)
  }

  return (
    <button className={styles.switcher} type="button" role="switch" aria-label="Dark mode"
      aria-checked={isDark} title={isDark ? 'Use light mode' : 'Use dark mode'} onClick={handleToggle}>
      <WeatherIcon name={isDark ? 'sun' : 'moon'} />
    </button>
  )
}
