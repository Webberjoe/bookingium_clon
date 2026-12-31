import { toast } from '@/lib/toast'
import { trpcReact } from '@/lib/trpc'
import { t } from '../../../../main/i18n/translate'

/** What every save and delete of the construction pages does afterwards */
export function useAfterChange(done?: () => void) {
  const utils = trpcReact.useUtils()
  return {
    onSuccess: () => {
      void utils.construction.invalidate()
      done?.()
    },
    onError: (error: { message: string }) =>
      void toast.error(t('Konnte nicht gespeichert werden'), { description: error.message })
  }
}
