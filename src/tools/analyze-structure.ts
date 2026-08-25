import { $ } from 'bun'
import { glob } from 'glob'
import * as path from 'path'

interface AnalyzeArgs {
  path?: string
  depth?: number
}

export async function analyzeStructure(ctx: any, args: AnalyzeArgs): Promise<string> {
  const rootPath = args.path || ctx.worktree || ctx.directory || '.'
  const maxDepth = args.depth || 5

  try {
    // Coleta de arquivos
    const headers = await glob('**/*.{h,hpp,hxx}', { cwd: rootPath, maxDepth })
    const sources = await glob('**/*.{c,cpp,cxx,cc}', { cwd: rootPath, maxDepth })
    const cmakes = await glob('**/CMakeLists.txt', { cwd: rootPath, maxDepth })
    const makefiles = await glob('**/Makefile', { cwd: rootPath, maxDepth })
    const buildDirs = await glob('**/build/', { cwd: rootPath, maxDepth, onlyDirectories: true })
    const testDirs = await glob('**/{test,tests,testing}/', { cwd: rootPath, maxDepth, onlyDirectories: true })
    const docDirs = await glob('**/{doc,docs,Documentation}/', { cwd: rootPath, maxDepth, onlyDirectories: true })

    // Análise de diretórios
    const allDirs = new Set<string>()
    for (const f of [...headers, ...sources]) {
      const dir = path.dirname(f)
      if (dir !== '.') allDirs.add(dir)
    }

    // Identificar padrão de projeto
    let pattern = 'unknown'
    if (cmakes.length > 0) pattern = 'cmake'
    else if (makefiles.length > 0) pattern = 'make'

    const hasStandardLayout = 
      Array.from(allDirs).some(d => d.includes('include')) &&
      Array.from(allDirs).some(d => d.includes('src'))

    const hasTests = testDirs.length > 0

    // Análise de includes
    const includeAnalysis = await analyzeIncludes(rootPath, headers, sources)

    // Geração do relatório
    const report = `
# 📊 Análise de Estrutura do Projeto C++

## 📁 Visão Geral
- **Caminho raiz:** \`${rootPath}\`
- **Padrão de build:** ${pattern}
- **Layout padrão:** ${hasStandardLayout ? '✅ Sim' : '⚠️ Não detectado'}
- **Testes:** ${hasTests ? '✅ Encontrados' : '⚠️ Não encontrados'}

## 📈 Estatísticas
| Tipo | Quantidade |
|------|-----------|
| Headers (.h/.hpp/.hxx) | ${headers.length} |
| Sources (.c/.cpp/.cxx/.cc) | ${sources.length} |
| CMakeLists.txt | ${cmakes.length} |
| Makefiles | ${makefiles.length} |
| Diretórios de build | ${buildDirs.length} |
| Diretórios de teste | ${testDirs.length} |
| Diretórios de docs | ${docDirs.length} |
| Diretórios únicos | ${allDirs.size} |

## 📂 Estrutura de Diretórios
${Array.from(allDirs).sort().map(d => `- \`${d}\``).join('\n')}

## 🔗 Análise de Includes
${includeAnalysis}

## 💡 Recomendações
${generateRecommendations(hasStandardLayout, hasTests, pattern, headers, sources, allDirs)}
`

    return report
  } catch (error) {
    return `❌ Erro na análise: ${error instanceof Error ? error.message : String(error)}`
  }
}

async function analyzeIncludes(rootPath: string, headers: string[], sources: string[]): Promise<string> {
  const fs = await import('fs')
  const includeMap = new Map<string, string[]>()
  const systemIncludes = new Set<string>()
  const localIncludes = new Set<string>()

  const allFiles = [...headers, ...sources]

  for (const file of allFiles.slice(0, 50)) { // Limita a 50 arquivos para performance
    try {
      const content = await fs.promises.readFile(path.join(rootPath, file), 'utf-8')
      const includes = content.match(/#include\s+[<"][^>"]+[>"]/g) || []

      includeMap.set(file, includes)

      for (const inc of includes) {
        if (inc.startsWith('#include <')) systemIncludes.add(inc.slice(10, -1))
        else localIncludes.add(inc.slice(10, -1))
      }
    } catch {
      // ignora erros de leitura
    }
  }

  const topSystem = Array.from(systemIncludes).sort((a, b) => {
    const countA = Array.from(includeMap.values()).flat().filter(i => i.includes(a)).length
    const countB = Array.from(includeMap.values()).flat().filter(i => i.includes(b)).length
    return countB - countA
  }).slice(0, 10)

  const topLocal = Array.from(localIncludes).sort((a, b) => {
    const countA = Array.from(includeMap.values()).flat().filter(i => i.includes(a)).length
    const countB = Array.from(includeMap.values()).flat().filter(i => i.includes(b)).length
    return countB - countA
  }).slice(0, 10)

  return `
**Top 10 Includes do Sistema:**
${topSystem.map(i => `- \`${i}\``).join('\n') || 'Nenhum encontrado'}

**Top 10 Includes Locais:**
${topLocal.map(i => `- \`${i}\``).join('\n') || 'Nenhum encontrado'}

**Total de arquivos analisados para includes:** ${Math.min(allFiles.length, 50)}
`
}

function generateRecommendations(
  hasStandardLayout: boolean,
  hasTests: boolean,
  pattern: string,
  headers: string[],
  sources: string[],
  dirs: Set<string>
): string {
  const recs: string[] = []

  if (!hasStandardLayout) {
    recs.push('1. **Adotar layout padrão:** Organize o projeto em `include/`, `src/`, `tests/` e `docs/` para melhor manutenibilidade.')
  }

  if (!hasTests) {
    recs.push('2. **Adicionar testes:** Crie um diretório `tests/` e configure um framework como GoogleTest ou Catch2.')
  }

  if (pattern === 'unknown') {
    recs.push('3. **Build system:** Considere adotar CMake como sistema de build padrão para melhor portabilidade.')
  }

  if (headers.length > 0 && sources.length > 0) {
    const ratio = headers.length / sources.length
    if (ratio < 0.5) {
      recs.push('4. **Headers insuficientes:** A razão header/source está baixa. Considere extrair mais interfaces.')
    } else if (ratio > 2) {
      recs.push('4. **Muitos headers:** A razão header/source está alta. Verifique se há headers não utilizados.')
    }
  }

  const dirList = Array.from(dirs)
  if (!dirList.some(d => d.toLowerCase().includes('cmake') || d.toLowerCase().includes('cmake_modules'))) {
    recs.push('5. **Módulos CMake:** Considere criar um diretório `cmake/` para módulos e configurações reutilizáveis.')
  }

  if (recs.length === 0) {
    return '✅ Estrutura do projeto parece bem organizada!'
  }

  return recs.join('\n')
}
