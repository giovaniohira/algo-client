import { app, BrowserWindow, ipcMain, nativeImage, safeStorage, session } from 'electron'
import { existsSync } from 'fs'
import { join } from 'path'
import { registerIpcHandlers } from './ipc'
import { invalidateCatalogCache, getLocalTotal, getCatalogSyncedAt } from './platform/local-catalog'
import { maybeSyncCatalog, STALE_MS } from './platform/catalog-sync'
import { applyZoom, attachZoomShortcuts, loadZoomFactor } from './zoom'

// ponytail: trim Chromium baseline RAM (spare renderer + bfcache)
app.commandLine.appendSwitch(
  'disable-features',
  'SpareRendererForSitePerProcess,BackForwardCache,CalculateNativeWinOcclusion'
)

const isDev = !app.isPackaged
const benchMode = process.env.ALGO_BENCH === '1'
const benchStart = benchMode ? process.hrtime.bigint() : 0n

function reportBenchMetrics(startupMs: number): void {
  const sumMetric = <T>(pick: (m: Electron.ProcessMetric) => T | undefined, add: (a: T, b: T) => T, zero: T): T =>
    app.getAppMetrics().reduce((acc, m) => {
      const v = pick(m)
      return v == null ? acc : add(acc, v)
    }, zero)

  setTimeout(() => {
    const ramKb = sumMetric((m) => m.memory?.workingSetSize, (a, b) => a + b, 0)
    const cpuSamples: number[] = []
    let n = 0

    const sampleCpu = (): void => {
      cpuSamples.push(sumMetric((m) => m.cpu?.percentCPUUsage, (a, b) => a + b, 0))
      n += 1
      if (n < 5) {
        setTimeout(sampleCpu, 1000)
        return
      }
      const avgCpu = cpuSamples.reduce((a, b) => a + b, 0) / cpuSamples.length
      console.log(`ALGO_BENCH:startup_ms=${startupMs.toFixed(0)}`)
      console.log(`ALGO_BENCH:idle_ram_mb=${(ramKb / 1024).toFixed(0)}`)
      console.log(`ALGO_BENCH:idle_cpu_pct=${avgCpu.toFixed(1)}`)
      app.quit()
    }

    sampleCpu()
  }, 12_000)
}

function windowIcon(): Electron.NativeImage | undefined {
  const path = app.isPackaged
    ? join(process.resourcesPath, 'icon.png')
    : join(process.cwd(), 'build', 'icon.png')
  if (!existsSync(path)) return undefined
  return nativeImage.createFromPath(path)
}

function broadcastCatalogProgress(progress: { phase: string; done: number; total: number }): void {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('catalog:sync-progress', progress)
  }
}

function broadcastCatalogDone(): void {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('catalog:sync-done')
  }
}

async function autoSyncCatalog(): Promise<void> {
  try {
    await maybeSyncCatalog(() => {
      const total = getLocalTotal()
      const syncedAt = getCatalogSyncedAt()
      const stale = !syncedAt || Date.now() - new Date(syncedAt).getTime() > STALE_MS
      return { missing: total === 0, stale: total > 0 && stale }
    }, broadcastCatalogProgress)
    invalidateCatalogCache()
    broadcastCatalogDone()
  } catch {
    // ponytail: stale/missing catalog keeps bundled copy; user can retry manually
  }
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    show: false,
    frame: process.platform === 'darwin',
    autoHideMenuBar: true,
    backgroundColor: '#121212',
    icon: windowIcon(),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
      backgroundThrottling: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    applyZoom(mainWindow, loadZoomFactor())
    mainWindow.show()
    if (benchMode) {
      reportBenchMetrics(Number(process.hrtime.bigint() - benchStart) / 1e6)
    }
  })

  attachZoomShortcuts(mainWindow, (factor) => {
    mainWindow.webContents.send('window:zoom-changed', factor)
  })

  const sendMaximized = (maximized: boolean) => {
    mainWindow.webContents.send('window:maximized', maximized)
  }
  mainWindow.on('maximize', () => sendMaximized(true))
  mainWindow.on('unmaximize', () => sendMaximized(false))

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  registerIpcHandlers()
  createWindow()
  void autoSyncCatalog()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

export { safeStorage, session, ipcMain, BrowserWindow }
