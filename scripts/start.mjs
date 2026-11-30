import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer, loadEnv } from 'vite'
import { walletConfig } from '../src/config.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)
const env = loadEnv('development', root)
const explicitEmulator = process.argv.includes('--emulators')
const { local } = walletConfig(
  explicitEmulator ? { ...env, VITE_WALLET_EMULATORS: 'true' } : env,
  true,
)
const open = process.argv.includes('--open')
const address = 'http://localhost:5188/'
if (open && process.platform === 'win32') {
  const existing = await fetch(address, { signal: AbortSignal.timeout(1200) })
    .then((response) => response.text())
    .catch(() => '')
  if (existing.includes('<title>Wallet · Personal finance</title>')) {
    spawn('explorer.exe', [address], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    }).unref()
    console.log('Wallet is running at ' + address)
    process.exit(0)
  }
}
let firebase
let server
if (local) {
  process.env.VITE_WALLET_EMULATORS = 'true'
  if (process.platform === 'win32') {
    const tempDir = path.join(root, '.wallet-runtime')
    mkdirSync(tempDir, { recursive: true })
    const javaDir = path.join(
      process.env.ProgramFiles || 'C:/Program Files',
      'Java',
    )
    const stableJdk =
      existsSync(javaDir) &&
      readdirSync(javaDir).find((name) => name.startsWith('jdk-21.'))
    if (stableJdk)
      process.env.Path =
        path.join(javaDir, stableJdk, 'bin') + path.delimiter + process.env.Path
    process.env.JAVA_TOOL_OPTIONS = [
      process.env.JAVA_TOOL_OPTIONS,
      '-Djdk.net.unixdomain.tmpdir="' + tempDir + '"',
      '-XX:ActiveProcessorCount=4',
    ]
      .filter(Boolean)
      .join(' ')
  }
  const args = [
    'node_modules/firebase-tools/lib/bin/firebase.js',
    'emulators:start',
    '--only',
    'auth,firestore',
    '--project',
    'demo-wallet-local',
    '--export-on-exit=.wallet-data',
  ]
  if (existsSync('.wallet-data/firebase-export-metadata.json'))
    args.push('--import=.wallet-data')
  firebase = spawn(process.execPath, args, {
    cwd: root,
    stdio: 'inherit',
    windowsHide: true,
  })
  firebase.on('exit', async (code) => {
    await server?.close()
    process.exit(code ?? 1)
  })
  let ready = false
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      const response = await fetch('http://127.0.0.1:4488/emulators', {
        signal: AbortSignal.timeout(800),
      })
      const services = await response.json()
      if (services.auth && services.firestore) {
        ready = true
        break
      }
    } catch {
      /* Wait for the local services. */
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  if (!ready) {
    firebase.kill('SIGINT')
    throw new Error(
      'Local Firebase did not start. Check the emulator output above.',
    )
  }
}
server = await createServer({
  root,
  server: { open, host: '127.0.0.1', port: 5188, strictPort: true },
})
try {
  await server.listen()
} catch (error) {
  firebase?.kill('SIGINT')
  throw error
}
server.printUrls()
console.log(
  local
    ? 'Firebase services are running on this PC.'
    : 'Using Firebase project ' + env.VITE_FIREBASE_PROJECT_ID + '.',
)
