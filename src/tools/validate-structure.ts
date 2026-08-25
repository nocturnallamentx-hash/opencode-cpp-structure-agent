import { glob } from 'glob'
import * as path from 'path'
import * as fs from 'fs'

interface ValidateArgs {
  path?: string
  strict?: boolean
}

export async function validateStructure(ctx: any, args: ValidateArgs): Promise<string> {
  const rootPath = args.path || ctx.worktree || ctx.directory || '.'
  const strict = args.strict || false

  try {
    const issues: string[] = []
    const warnings: string[] = []
    const passed: string[] = []

    // 1. Verificar CMakeLists.txt no root
    const hasRootCMake = fs.existsSync(path.join(rootPath, 'CMakeLists.txt'))
    if (hasRootCMake) {
      passed.push('CMakeLists.txt presente no diretório raiz')
    } else {
      issues.push('CMakeLists.txt não encontrado no diretório raiz')
    }

    // 2. Verificar estrutura de diretórios
    const hasInclude = fs.existsSync(path.join(rootPath, 'include'))
    const hasSrc = fs.existsSync(path.join(rootPath, 'src'))
    const hasTests = fs.existsSync(path.join(rootPath, 'tests')) || fs.existsSync(path.join(rootPath, 'test'))
    const hasDocs = fs.existsSync(path.join(rootPath, 'docs')) || fs.existsSync(path.join(rootPath, 'doc'))

    if (hasInclude && hasSrc) {
      passed.push('Estrutura include/src presente')
    } else {
      warnings.push('Estrutura padrão include/ e src/ não encontrada')
    }

    if (hasTests) passed.push('Diretório de testes presente')
    else warnings.push('Diretório de testes não encontrado')

    if (hasDocs) passed.push('Diretório de documentação presente')
    else if (strict) warnings.push('Diretório de documentação não encontrado')

    // 3. Verificar headers
    const headers = await glob('**/*.{h,hpp,hxx}', { cwd: rootPath, maxDepth: 5 })
    const noGuards: string[] = []
    const badNaming: string[] = []

    for (const h of headers) {
      try {
        const content = await fs.promises.readFile(path.join(rootPath, h), 'utf-8')

        // Include guards
        const hasPragmaOnce = content.includes('#pragma once')
        const hasIncludeGuard = /#ifndef\s+\w+_H/.test(content) || /#ifndef\s+\w+_HPP/.test(content)
        if (!hasPragmaOnce && !hasIncludeGuard) {
          noGuards.push(h)
        }

        // Nomenclatura
        const basename = path.basename(h)
        if (strict && /[A-Z]/.test(basename) && !basename.match(/^[A-Z][a-zA-Z]*\.hpp?$/)) {
          badNaming.push(h)
        }
      } catch {
        // ignora
      }
    }

    if (noGuards.length === 0) {
      passed.push('Todos os headers possuem proteção contra inclusão múltipla')
    } else {
      issues.push(`${noGuards.length} headers sem include guards`)
    }

    if (badNaming.length > 0) {
      warnings.push(`${badNaming.length} headers com nomenclatura inconsistente`)
    }

    // 4. Verificar arquivos órfãos
    const sources = await glob('**/*.{c,cpp,cxx,cc}', { cwd: rootPath, maxDepth: 5 })
    const orphaned: string[] = []

    for (const s of sources) {
      const base = path.basename(s, path.extname(s))
      const hasHeader = headers.some(h => path.basename(h, path.extname(h)) === base)
      if (!hasHeader && !s.includes('/test/') && !s.includes('/tests/') && !s.includes('/main')) {
        orphaned.push(s)
      }
    }

    if (orphaned.length > 0) {
      warnings.push(`${orphaned.length} sources sem header correspondente (excluindo tests e main)`)
    }

    // 5. Verificar .gitignore
    const hasGitignore = fs.existsSync(path.join(rootPath, '.gitignore'))
    if (hasGitignore) {
      const gitignore = await fs.promises.readFile(path.join(rootPath, '.gitignore'), 'utf-8')
      if (gitignore.includes('build/') || gitignore.includes('/build')) {
        passed.push('.gitignore ignora diretórios de build')
      } else {
        warnings.push('.gitignore não ignora diretórios de build')
      }
    } else {
      issues.push('.gitignore não encontrado')
    }

    // 6. Verificar README
    const hasReadme = fs.existsSync(path.join(rootPath, 'README.md')) || 
                      fs.existsSync(path.join(rootPath, 'README'))
    if (hasReadme) passed.push('README presente')
    else warnings.push('README não encontrado')

    // Gerar relatório
    const score = Math.round((passed.length / (passed.length + issues.length + warnings.length)) * 100)
    const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : 'D'

    return `
# ✅ Validação de Estrutura C++

## 📊 Pontuação: ${score}% (Nota ${grade})

### ✅ Aprovado (${passed.length})
${passed.map(p => `- ${p}`).join('\n') || 'Nenhum'}

### ⚠️ Avisos (${warnings.length})
${warnings.map(w => `- ${w}`).join('\n') || 'Nenhum'}

### ❌ Problemas (${issues.length})
${issues.map(i => `- ${i}`).join('\n') || 'Nenhum'}

${noGuards.length > 0 ? `\n### Headers sem Include Guards (${noGuards.length})
${noGuards.slice(0, 10).map(h => `- \`${h}\``).join('\n')}` : ''}

${orphaned.length > 0 ? `\n### Sources Órfãos (${orphaned.length})
${orphaned.slice(0, 10).map(s => `- \`${s}\``).join('\n')}` : ''}

---
${score >= 75 ? '✅ Estrutura geralmente saudável!' : '⚠️ Recomenda-se atenção aos problemas listados acima.'}
`
  } catch (error) {
    return `❌ Erro na validação: ${error instanceof Error ? error.message : String(error)}`
  }
}
