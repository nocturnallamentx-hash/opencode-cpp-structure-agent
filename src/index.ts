import type { Plugin, tool } from '@opencode-ai/plugin'
import { analyzeStructure } from './tools/analyze-structure.js'
import { generateCMake } from './tools/generate-cmake.js'
import { organizeIncludes } from './tools/organize-includes.js'
import { suggestRefactoring } from './tools/suggest-refactoring.js'
import { validateStructure } from './tools/validate-structure.js'

/**
 * C++ Structure Agent - Plugin para OpenCode
 * 
 * Especialista em organização de estrutura de projetos C++.
 * Fornece ferramentas para análise, geração de build systems,
 * organização de includes e validação de conformidade com best practices.
 */
export const CppStructureAgent: Plugin = async (ctx) => {
  const { project, directory, worktree, $ } = ctx

  console.log(`[CppStructureAgent] Inicializado no projeto: ${project.id}`)
  console.log(`[CppStructureAgent] Worktree: ${worktree}`)

  return {
    // === FERRAMENTAS CUSTOMIZADAS ===
    tool: {
      // Analisa a estrutura atual do projeto C++
      cpp_analyze_structure: tool({
        description: `Analisa a estrutura de diretórios e arquivos de um projeto C++,
identificando headers, sources, tests, build systems e padrões de organização.
Retorna um relatório detalhado com recomendações de melhoria.`,
        args: {
          path: tool.schema.string().optional().describe('Caminho raiz do projeto (default: worktree atual)'),
          depth: tool.schema.number().optional().describe('Profundidade máxima de análise (default: 5)'),
        },
        execute: async (args) => analyzeStructure(ctx, args),
      }),

      // Gera/atualiza CMakeLists.txt
      cpp_generate_cmake: tool({
        description: `Gera ou atualiza arquivos CMakeLists.txt para o projeto C++,
identificando targets, dependências, headers e sources automaticamente.`,
        args: {
          path: tool.schema.string().optional().describe('Caminho raiz do projeto'),
          standard: tool.schema.string().optional().describe('Padrão C++ (default: 20)'),
          testing: tool.schema.boolean().optional().describe('Incluir configuração de testes (default: true)'),
        },
        execute: async (args) => generateCMake(ctx, args),
      }),

      // Organiza includes e forward declarations
      cpp_organize_includes: tool({
        description: `Analisa e reorganiza diretivas #include em arquivos C++,
eliminando duplicatas, convertendo para forward declarations quando possível,
e ordenando seguindo o padrão do projeto (system, library, local).`,
        args: {
          path: tool.schema.string().optional().describe('Caminho do arquivo ou diretório'),
          dry_run: tool.schema.boolean().optional().describe('Apenas simular, não modificar (default: false)'),
        },
        execute: async (args) => organizeIncludes(ctx, args),
      }),

      // Sugere refatorações estruturais
      cpp_suggest_refactoring: tool({
        description: `Analisa o projeto e sugere refatorações estruturais:
- Extração de bibliotecas
- Reorganização de namespaces
- Separação de interfaces e implementações
- Identificação de circular dependencies`,
        args: {
          path: tool.schema.string().optional().describe('Caminho raiz do projeto'),
          focus: tool.schema.enum(['all', 'namespaces', 'dependencies', 'interfaces']).optional()
            .describe('Foco da análise (default: all)'),
        },
        execute: async (args) => suggestRefactoring(ctx, args),
      }),

      // Valida estrutura contra best practices
      cpp_validate_structure: tool({
        description: `Valida a estrutura do projeto C++ contra best practices:
- Verifica se headers têm include guards
- Checa se há CMakeLists.txt no root
- Valida nomenclatura de arquivos
- Verifica separação src/include/tests
- Identifica arquivos órfãos`,
        args: {
          path: tool.schema.string().optional().describe('Caminho raiz do projeto'),
          strict: tool.schema.boolean().optional().describe('Modo estrito (default: false)'),
        },
        execute: async (args) => validateStructure(ctx, args),
      }),
    },

    // === HOOKS ===
    'session.created': async () => {
      console.log('[CppStructureAgent] Sessão iniciada. Pronto para organizar projetos C++.')
    },

    'tool.execute.before': async (input, output) => {
      // Log de ferramentas relacionadas a C++
      if (input.tool && input.tool.startsWith('cpp_')) {
        console.log(`[CppStructureAgent] Executando: ${input.tool}`)
      }
    },

    // === CONFIGURAÇÃO DO AGENTE ===
    config: async (config) => {
      // Adiciona configurações específicas do agente
      if (!config.cppStructureAgent) {
        config.cppStructureAgent = {
          enabled: true,
          defaultStandard: '20',
          enforceIncludeGuards: true,
          preferForwardDeclarations: true,
          namespaceConvention: 'project_name',
        }
      }
    },
  }
}

export default CppStructureAgent
