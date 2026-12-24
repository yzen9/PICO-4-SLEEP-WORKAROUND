import type { AppConfig, SetupOutcome } from '../types'
import { serialQueue } from './async'

export function configWriter(initial: AppConfig, save: (config: AppConfig) => Promise<void>) {
  let committed = initial
  const enqueue = serialQueue()
  return (patch: Partial<AppConfig>) =>
    enqueue(async () => {
      // Merge at execution time so a rejected patch cannot leak into a queued save.
      if (
        Object.entries(patch).every(([key, value]) => committed[key as keyof AppConfig] === value)
      )
        return committed
      const next = { ...committed, ...patch }
      await save(next)
      committed = next
      return next
    })
}

export async function saveWirelessSetup(
  setup: Promise<SetupOutcome>,
  update: (patch: Partial<AppConfig>) => Promise<AppConfig>,
) {
  const { ip } = await setup
  return update({ last_connection_mode: 'wireless', ip_address: ip })
}
