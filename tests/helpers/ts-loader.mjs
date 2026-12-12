// 让 Node 22 的 --experimental-strip-types 能解析项目里无扩展名的相对 TS 导入，
// 并把 JSON 配置作为默认导出提供（项目代码未使用 import attributes）。
import { fileURLToPath, pathToFileURL } from 'node:url'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve as resolvePath } from 'node:path'

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.')) {
    const parent = context.parentURL ?? pathToFileURL(process.cwd() + '/').href
    const candidate = resolvePath(dirname(fileURLToPath(parent)), specifier)
    if (specifier.endsWith('.json') && existsSync(candidate)) {
      return { url: pathToFileURL(candidate).href, shortCircuit: true, format: 'json-module' }
    }
    if (!/\.[cm]?[jt]s$/.test(specifier)) {
      for (const tried of [candidate + '.ts', candidate + '/index.ts']) {
        if (existsSync(tried)) {
          return nextResolve(pathToFileURL(tried).href, context)
        }
      }
    }
  }
  return nextResolve(specifier, context)
}

export async function load(url, context, nextLoad) {
  if (context.format === 'json-module') {
    const source = readFileSync(fileURLToPath(url), 'utf8')
    return { format: 'module', shortCircuit: true, source: `export default ${source}` }
  }
  return nextLoad(url, context)
}
