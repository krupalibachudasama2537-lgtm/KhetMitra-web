import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'

/** After a build, writes dist/sw.js with the list of files to save for offline use (template: pwa/sw.js). */
export function offlinePlugin(): Plugin {
  let config: ResolvedConfig

  return {
    name: 'khetmitra-offline',
    apply: 'build',
    configResolved(resolved) {
      config = resolved
    },
    async closeBundle() {
      const outDir = path.resolve(config.root, config.build.outDir)
      const entries = await readdir(outDir, { recursive: true, withFileTypes: true })
      const files = entries
        .filter((e) => e.isFile() && !e.name.startsWith('.') && e.name !== 'sw.js' && e.name !== 'robots.txt')
        .map((e) => '/' + path.relative(outDir, path.join(e.parentPath, e.name)).split(path.sep).join('/'))
        .sort()

      const template = await readFile(path.resolve(config.root, 'pwa/sw.js'), 'utf8')

      // the version changes whenever a file changes, so the browser notices a new deploy
      const version = async (list: string[], extra = '') => {
        const hash = createHash('sha256').update(extra)
        for (const file of list) hash.update(file).update(await readFile(path.join(outDir, file)))
        return hash.digest('hex').slice(0, 12)
      }

      const model = files.filter((f) => f.startsWith('/models/'))
      const app = files.filter((f) => !f.startsWith('/models/'))

      const sw = template
        .replace('__APP_FILES__', JSON.stringify(app))
        .replace('__MODEL_FILES__', JSON.stringify(model))
        .replace('__APP_VERSION__', await version(app, template))
        .replace('__MODEL_VERSION__', await version(model))
      await writeFile(path.join(outDir, 'sw.js'), sw)
    },
  }
}
