import styles from './Avatar.module.css'

// Круглая аватарка с первой буквой имени
export default function Avatar({
  name,
  size = 28,
}: {
  name: string
  size?: number
}) {
  return (
    <span
      className={styles.avatar}
      style={{ width: size, height: size, fontSize: size * 0.45 }}
      title={name}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  )
}
