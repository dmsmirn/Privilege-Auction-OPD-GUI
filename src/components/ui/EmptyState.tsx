import type { ReactNode } from 'react'
import Icon, { type IconName } from './Icon'
import styles from './EmptyState.module.css'

export default function EmptyState({
  icon = 'list',
  title,
  children,
}: {
  icon?: IconName
  title: string
  children?: ReactNode
}) {
  return (
    <div className={styles.box}>
      <span className={styles.icon}>
        <Icon name={icon} size={26} />
      </span>
      <b>{title}</b>
      {children && <p className="muted">{children}</p>}
    </div>
  )
}
