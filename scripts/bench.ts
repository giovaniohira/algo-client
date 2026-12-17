import { spawn } from 'child_process'
import { existsSync, readdirSync, statSync } from 'fs'
import { createRequire } from 'module'
import { join } from 'path'

const root = join(import.meta.dirname, '..')
const require = createRequire(import.meta.url)

type BenchMetrics = {
  startup_ms: string
  idle_ram_mb: string
  idle_cpu_pct: string
}

function findInstaller(): { path: string; mb: number } | null {
  const releaseDir = join(root, 'release')
  if (!existsSync(releaseDir)) return null
  const exes = readdirSync(releaseDir).filter((f) => f.endsWith('-setup.exe'))
  if (!exes.length) return null
  const path = join(releaseDir, exes.sort().at(-1)!)
  return { path, mb: statSync(path).size / 1024 / 1024 }
}

function parseBenchLine(line: string, metrics: Partial<BenchMetrics>): void {
  const match = line.match(/ALGO_BENCH:(startup_ms|idle_ram_mb|idle_cpu_pct)=(.+)/)
  if (match) metrics[match[1] as keyof BenchMetrics] = match[2]
}

function runBench(exe?: string): Promise<BenchMetrics> {
  return new Promise((resolve, reject) => {
    const metrics: Partial<BenchMetrics> = {}
    const bin = exe ?? (require('electron') as string)
    const args = exe ? [] : ['.']
    const child = spawn(bin, args, {
      cwd: root,
      env: { ...process.env, ALGO_BENCH: '1', ELECTRON_RENDERER_URL: '' },
      stdio: ['ignore', 'pipe', 'pipe']
    })

    const onData = (buf: Buffer): void => {
      for (const line of buf.toString().split(/\r?\n/)) parseBenchLine(line.trim(), metrics)
    }

    child.stdout?.on('data', onData)
    child.stderr?.on('data', onData)

    const timer = setTimeout(() => {
      child.kill()
      reject(new Error('bench timed out after 90s'))
    }, 90_000)

    child.on('close', () => {
      clearTimeout(timer)
      if (metrics.startup_ms && metrics.idle_ram_mb && metrics.idle_cpu_pct) {
        resolve(metrics as BenchMetrics)
        return
      }
      reject(new Error('bench finished without metrics (is the production build present?)'))
    })
  })
}

async function main(): Promise<void> {
  const exeArg = process.argv.find((a) => a.startsWith('--exe='))?.slice('--exe='.length)
  const installer = findInstaller()

  console.log('Algo Client — performance bench\n')

  if (installer) {
    console.log(`Installer: ${installer.mb.toFixed(1)} MB`)
    console.log(`  ${installer.path}\n`)
  } else {
    console.log('Installer: (not found — run `npm run dist:win` first)\n')
  }

  if (!exeArg && !existsSync(join(root, 'out/main/index.js'))) {
    throw new Error('missing production build — run `npm run build` first')
  }

  console.log('Measuring startup + 12s idle window (5 CPU samples)...')
  const m = await runBench(exeArg)
  console.log('')
  console.log(`Startup:   ${m.startup_ms} ms`)
  console.log(`Idle RAM:  ${m.idle_ram_mb} MB`)
  console.log(`CPU idle:  ${m.idle_cpu_pct}%`)
}

main().catch((err: Error) => {
  console.error(err.message)
  process.exit(1)
})
