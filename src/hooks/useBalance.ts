import { getMe } from '../api'
import { useApp } from '../store/context'
import { useFetch } from './useFetch'

// Баланс = данные сервера + то, что изменилось на сайте
// (покупки, награды, помощь, сгорание). Не меньше нуля.
export function useBalance() {
  const me = useFetch(getMe)
  const { pointsDelta } = useApp()
  const server = me.data?.balance
  return {
    balance:
      server === undefined ? undefined : Math.max(0, server + pointsDelta),
    loading: me.loading,
    error: me.error,
    reload: me.reload,
  }
}
