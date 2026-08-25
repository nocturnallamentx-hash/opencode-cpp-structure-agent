import { glob } from 'glob'
import * as path from 'path'
import * as fs from 'fs'

interface RefactorArgs {
  path?: string
  focus?: 'all' | 'namespaces' | 'dependencies' | 'interfaces'
}

export async function suggestRefactoring(ctx: any, args: RefactorArgs): Promise<string> {
  const rootPath = args.path || ctx.worktree || ctx.directory || '.'
  const focus = args.focus || 'all'

  try {
    const headers = await glob('**/*.{h,hpp,hxx}', { cwd: rootPath, maxDepth: 5 })
    const sources = await glob('**/*.{c,cpp,cxx,cc}', { cwd: rootPath, maxDepth: 5 })
    const allFiles = [...headers, ...sources]

    let report = '# 🔧 Sugestões de Refatoração Estrutural\n\n'

    if (focus === 'all' || focus === 'namespaces') {
      report += await analyzeNamespaces(rootPath, allFiles)
    }

    if (focus === 'all' || focus === 'dependencies') {
      report += await analyzeDependencies(rootPath, allFiles)
    }

    if (focus === 'all' || focus === 'interfaces') {
      report += await analyzeInterfaces(rootPath, headers, sources)
    }

    return report
  } catch (error) {
    return `❌ Erro: ${error instanceof Error ? error.message : String(error)}`
  }
}

async function analyzeNamespaces(rootPath: string, files: string[]): Promise<string> {
  const namespaceMap = new Map<string, string[]>()

  for (const file of files.slice(0, 50)) {
    try {
      const content = await fs.promises.readFile(path.join(rootPath, file), 'utf-8')
      const nsMatches = content.match(/namespace\s+([a-zA-Z_][a-zA-Z0-9_:]*)/g) || []

      for (const match of nsMatches) {
        const ns = match.replace('namespace ', '')
        if (!namespaceMap.has(ns)) namespaceMap.set(ns, [])
        namespaceMap.get(ns)!.push(file)
      }
    } catch {
      // ignora
    }
  }

  let result = '## 📛 Análise de Namespaces\n\n'

  if (namespaceMap.size === 0) {
    result += '⚠️ Nenhum namespace encontrado. Considere encapsular seu código em namespaces para evitar poluição do namespace global.\n\n'
  } else {
    result += '| Namespace | Arquivos |\n|-----------|----------|\n'
    for (const [ns, fileList] of namespaceMap) {
      result += `| \`${ns}\` | ${fileList.length} |\n`
    }
    result += '\n'

    // Verificar inconsistências
    const globalNsFiles = files.filter(f => {
      try {
        const content = fs.readFileSync(path.join(rootPath, f), 'utf-8')
        return !content.includes('namespace ') && (content.includes('class ') || content.includes('struct '))
      } catch { return false }
    })

    if (globalNsFiles.length > 0) {
      result += `⚠️ **Classes/structs no namespace global** em ${globalNsFiles.length} arquivos. Considere mover para um namespace apropriado.\n\n`
    }
  }

  return result
}

async function analyzeDependencies(rootPath: string, files: string[]): Promise<string> {
  const includeGraph = new Map<string, Set<string>>()
  const circularDeps: string[][] = []

  for (const file of files.slice(0, 50)) {
    try {
      const content = await fs.promises.readFile(path.join(rootPath, file), 'utf-8')
      const includes = content.match(/#include\s+"([^"]+)"/g) || []

      includeGraph.set(file, new Set())
      for (const inc of includes) {
        const incPath = inc.replace(/#include\s+"/, '').replace(/"$/, '')
        includeGraph.get(file)!.add(incPath)
      }
    } catch {
      // ignora
    }
  }

  // Detectar dependências circulares simples (A -> B -> A)
  for (const [file, deps] of includeGraph) {
    for (const dep of deps) {
      const depFull = files.find(f => f.endsWith(dep) || f.endsWith(path.basename(dep)))
      if (depFull && includeGraph.has(depFull)) {
        const depDeps = includeGraph.get(depFull)!
        const fileName = path.basename(file)
        for (const dd of depDeps) {
          if (dd.includes(fileName)) {
            circularDeps.push([file, depFull])
          }
        }
      }
    }
  }

  let result = '## 🔗 Análise de Dependências\n\n'

  if (circularDeps.length > 0) {
    result += '⚠️ **Dependências circulares detectadas:**\n'
    for (const [a, b] of circularDeps) {
      result += `- \`${a}\` ↔ \`${b}\`\n`
    }
    result += '\n💡 **Sugestão:** Use forward declarations para quebrar dependências circulares.\n\n'
  } else {
    result += '✅ Nenhuma dependência circular detectada.\n\n'
  }

  // Verificar includes desnecessários
  const unnecessaryIncludes: string[] = []
  for (const file of files.slice(0, 30)) {
    try {
      const content = await fs.promises.readFile(path.join(rootPath, file), 'utf-8')
      const includes = content.match(/#include\s+[<"][^>"]+[>"]/g) || []

      for (const inc of includes) {
        const incName = inc.replace(/#include\s+[<"]/, '').replace(/[>"]$/, '')
        const baseName = path.basename(incName, path.extname(incName))

        // Heurística simples: se o nome do include não aparece no resto do arquivo
        const restOfFile = content.replace(inc, '')
        if (!restOfFile.includes(baseName) && baseName.length > 3) {
          unnecessaryIncludes.push(`${file}: ${incName}`)
        }
      }
    } catch {
      // ignora
    }
  }

  if (unnecessaryIncludes.length > 0) {
    result += `⚠️ **Possíveis includes desnecessários** (${unnecessaryIncludes.length} suspeitos):\n`
    result += unnecessaryIncludes.slice(0, 10).map(i => `- \`${i}\``).join('\n')
    result += '\n\n'
  }

  return result
}

async function analyzeInterfaces(rootPath: string, headers: string[], sources: string[]): Promise<string> {
  let result = '## 🏗️ Análise de Interfaces\n\n'

  // Verificar headers sem include guards
  const noGuards: string[] = []
  for (const h of headers.slice(0, 50)) {
    try {
      const content = await fs.promises.readFile(path.join(rootPath, h), 'utf-8')
      const hasPragmaOnce = content.includes('#pragma once')
      const hasIncludeGuard = /#ifndef\s+\w+_H/.test(content) || /#ifndef\s+\w+_HPP/.test(content)

      if (!hasPragmaOnce && !hasIncludeGuard) {
        noGuards.push(h)
      }
    } catch {
      // ignora
    }
  }

  if (noGuards.length > 0) {
    result += `⚠️ **Headers sem include guards** (${noGuards.length}):\n`
    result += noGuards.slice(0, 10).map(h => `- \`${h}\``).join('\n')
    result += '\n\n💡 **Sugestão:** Adicione `#pragma once` ou include guards tradicionais.\n\n'
  } else {
    result += '✅ Todos os headers possuem proteção contra inclusão múltipla.\n\n'
  }

  // Verificar separação interface/implementação
  const headerOnly = headers.filter(h => {
    const base = path.basename(h, path.extname(h))
    return !sources.some(s => path.basename(s, path.extname(s)) === base)
  })

  if (headerOnly.length > 0) {
    result += `ℹ️ **Headers sem arquivo de implementação correspondente** (${headerOnly.length}):\n`
    result += headerOnly.slice(0, 10).map(h => `- \`${h}\` (pode ser header-only)`).join('\n')
    result += '\n\n'
  }

  return result
}
