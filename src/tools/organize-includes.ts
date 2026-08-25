import * as fs from 'fs'
import * as path from 'path'
import { glob } from 'glob'

interface OrganizeArgs {
  path?: string
  dry_run?: boolean
}

interface IncludeGroup {
  system: string[]
  library: string[]
  local: string[]
  forward: string[]
}

export async function organizeIncludes(ctx: any, args: OrganizeArgs): Promise<string> {
  const targetPath = args.path || ctx.worktree || ctx.directory || '.'
  const dryRun = args.dry_run || false

  try {
    const stats = await fs.promises.stat(targetPath)
    let files: string[]

    if (stats.isDirectory()) {
      files = await glob('**/*.{h,hpp,hxx,c,cpp,cxx,cc}', { cwd: targetPath, absolute: true })
    } else {
      files = [path.resolve(targetPath)]
    }

    const results: string[] = []
    let modifiedCount = 0

    for (const file of files) {
      const result = await processFile(file, dryRun)
      if (result.changed) {
        modifiedCount++
        results.push(`✅ ${path.basename(file)}: ${result.changes}`)
      }
    }

    const mode = dryRun ? '[SIMULAÇÃO]' : '[EXECUÇÃO]'
    return `
${mode} Organização de Includes

**Arquivos analisados:** ${files.length}
**Arquivos modificados:** ${modifiedCount}

${results.length > 0 ? '**Detalhes:**\n' + results.join('\n') : 'Nenhuma alteração necessária.'}

${dryRun ? '\n> 💡 Use dry_run=false para aplicar as alterações.' : ''}
`
  } catch (error) {
    return `❌ Erro: ${error instanceof Error ? error.message : String(error)}`
  }
}

async function processFile(filePath: string, dryRun: boolean): Promise<{ changed: boolean; changes: string }> {
  const content = await fs.promises.readFile(filePath, 'utf-8')

  // Extrair includes existentes
  const includeRegex = /#include\s+([<"])([^>"]+)[>"]/g
  const includes: { type: '<' | '"'; path: string; full: string }[] = []
  let match

  while ((match = includeRegex.exec(content)) !== null) {
    includes.push({ type: match[1] as '<' | '"', path: match[2], full: match[0] })
  }

  if (includes.length === 0) {
    return { changed: false, changes: 'Sem includes' }
  }

  // Agrupar includes
  const groups: IncludeGroup = { system: [], library: [], local: [], forward: [] }
  const seen = new Set<string>()

  for (const inc of includes) {
    const key = `${inc.type}${inc.path}`
    if (seen.has(key)) continue
    seen.add(key)

    if (inc.type === '<') {
      if (isSystemHeader(inc.path)) {
        groups.system.push(inc.full)
      } else {
        groups.library.push(inc.full)
      }
    } else {
      groups.local.push(inc.full)
    }
  }

  // Ordenar cada grupo
  groups.system.sort()
  groups.library.sort()
  groups.local.sort()

  // Construir novo bloco de includes
  const newIncludes: string[] = []

  if (groups.system.length > 0) {
    newIncludes.push('// System headers')
    newIncludes.push(...groups.system)
    newIncludes.push('')
  }

  if (groups.library.length > 0) {
    newIncludes.push('// Third-party libraries')
    newIncludes.push(...groups.library)
    newIncludes.push('')
  }

  if (groups.local.length > 0) {
    newIncludes.push('// Project headers')
    newIncludes.push(...groups.local)
  }

  const newIncludeBlock = newIncludes.join('\n')
  const oldIncludeBlock = includes.map(i => i.full).join('\n')

  if (newIncludeBlock === oldIncludeBlock) {
    return { changed: false, changes: 'Já organizado' }
  }

  // Substituir no conteúdo
  const newContent = content.replace(
    new RegExp(`([\t ]*#include\s+[<"][^>"]+[>"][\t ]*\n?)+`, 'g'),
    newIncludeBlock + '\n'
  )

  if (!dryRun) {
    await fs.promises.writeFile(filePath, newContent, 'utf-8')
  }

  const changes = [
    groups.system.length > 0 ? `${groups.system.length} system` : '',
    groups.library.length > 0 ? `${groups.library.length} library` : '',
    groups.local.length > 0 ? `${groups.local.length} local` : '',
  ].filter(Boolean).join(', ')

  return { changed: true, changes }
}

function isSystemHeader(header: string): boolean {
  const systemHeaders = [
    'iostream', 'fstream', 'sstream', 'iomanip',
    'string', 'vector', 'map', 'set', 'unordered_map', 'unordered_set',
    'list', 'deque', 'queue', 'stack', 'array',
    'algorithm', 'numeric', 'functional', 'iterator',
    'memory', 'utility', 'tuple', 'optional', 'variant',
    'thread', 'mutex', 'future', 'atomic', 'condition_variable',
    'chrono', 'ctime', 'ratio',
    'regex', 'random',
    'exception', 'stdexcept', 'system_error',
    'type_traits', 'typeinfo', 'typeindex',
    'limits', 'climits', 'cfloat',
    'cstdint', 'cstddef', 'cstdlib', 'cstring', 'cstdio',
    'cmath', 'complex', 'valarray',
    'cassert', 'cerrno', 'csetjmp', 'csignal',
    'locale', 'codecvt',
    'initializer_list', 'bitset',
    'filesystem',
    'span', 'ranges', 'concepts', 'coroutine',
    'compare', 'version', 'source_location',
    'expected', 'generator', 'print',
    'stop_token', 'latch', 'barrier', 'semaphore',
    'syncstream', 'format',
  ]

  return systemHeaders.includes(header.toLowerCase()) ||
    header.startsWith('c') && header.length <= 8
}
