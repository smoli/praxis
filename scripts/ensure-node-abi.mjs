// Pre-test guard: better-sqlite3 is native, so running the Electron app rebuilds
// it for Electron's ABI, which then can't load under Node (vitest). This checks
// the current ABI and rebuilds for Node only when needed (fast no-op otherwise).
import { execSync } from 'node:child_process'

try {
  const { default: Database } = await import('better-sqlite3')
  new Database(':memory:').close()
} catch (error) {
  if (String(error).includes('NODE_MODULE_VERSION')) {
    console.error('better-sqlite3 is built for another ABI — rebuilding for Node…')
    execSync('npm rebuild better-sqlite3', { stdio: 'inherit' })
  } else {
    throw error
  }
}
