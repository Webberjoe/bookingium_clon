import { configDefaults, defineConfig } from 'vitest/config'
import { resolve } from 'path'

// The two sync suites simulate several computers on real database files and take two minutes
// on a 4-core Windows runner. Run next to the rest, they starve it: plain tests there took
// 16-19 s and failed their timeout. They run as a group of their own after everything else.
const SYNC_SUITES = ['tests/sync.test.ts', 'tests/staff_sync.test.ts']

export default defineConfig({
  test: {
    environment: 'node',
    // Repositories import electron transitively (db/index uses require at
    // runtime only); the alias keeps module resolution out of electron.
    testTimeout: 15000,
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['tests/**/*.test.ts'],
          exclude: [...configDefaults.exclude, ...SYNC_SUITES],
          sequence: { groupOrder: 0 }
        }
      },
      {
        extends: true,
        test: { name: 'sync', include: SYNC_SUITES, sequence: { groupOrder: 1 } }
      }
    ]
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src/renderer/src')
    }
  }
})
