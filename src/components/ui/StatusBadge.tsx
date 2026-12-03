import { STATUS_LABEL, type ViewStatus } from '../../utils/format'
import styles from './StatusBadge.module.css'

// Статус задачи: цветная точка + подпись
export default function StatusBadge({ status }: { status: ViewStatus }) {
  return (
    <span className={`${styles.badge} ${styles[status]}`}>
      <i className={styles.dot} />
      {STATUS_LABEL[status]}
    </span>
  )
}
