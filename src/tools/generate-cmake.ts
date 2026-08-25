import { $ } from 'bun'
import { glob } from 'glob'
import * as path from 'path'
import * as fs from 'fs'

interface CMakeArgs {
  path?: string
  standard?: string
  testing?: boolean
}

export async function generateCMake(ctx: any, args: CMakeArgs): Promise<string> {
  const rootPath = args.path || ctx.worktree || ctx.directory || '.'
  const standard = args.standard || '20'
  const testing = args.testing !== false

  try {
    // Detectar estrutura
    const headers = await glob('**/*.{h,hpp,hxx}', { cwd: rootPath, maxDepth: 5 })
    const sources = await glob('**/*.{c,cpp,cxx,cc}', { cwd: rootPath, maxDepth: 5 })
    const hasTests = (await glob('**/{test,tests}/**/*.{cpp,cxx,cc}', { cwd: rootPath, maxDepth: 5 })).length > 0

    const projectName = path.basename(path.resolve(rootPath))
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')

    // Detectar bibliotecas comuns
    const allContent = await readSampleFiles(rootPath, [...headers, ...sources])
    const detectedLibs = detectLibraries(allContent)

    // Gerar CMakeLists.txt raiz
    const rootCMake = generateRootCMake(projectName, standard, testing, hasTests, detectedLibs)
    const rootCMakePath = path.join(rootPath, 'CMakeLists.txt')

    // Verificar se já existe
    let action = 'criado'
    if (fs.existsSync(rootCMakePath)) {
      action = 'atualizado'
      // Fazer backup
      fs.copyFileSync(rootCMakePath, `${rootCMakePath}.backup`)
    }

    fs.writeFileSync(rootCMakePath, rootCMake, 'utf-8')

    // Gerar CMakeLists.txt para src/ se existir
    const srcPath = path.join(rootPath, 'src')
    if (fs.existsSync(srcPath) && fs.statSync(srcPath).isDirectory()) {
      const srcSources = sources.filter(s => s.startsWith('src/'))
      if (srcSources.length > 0) {
        const srcCMake = generateSrcCMake(projectName, srcSources)
        const srcCMakePath = path.join(srcPath, 'CMakeLists.txt')
        fs.writeFileSync(srcCMakePath, srcCMake, 'utf-8')
      }
    }

    // Gerar CMakeLists.txt para tests/ se existir
    if (testing && hasTests) {
      const testPath = path.join(rootPath, 'tests')
      if (fs.existsSync(testPath) && fs.statSync(testPath).isDirectory()) {
        const testCMake = generateTestCMake(projectName)
        const testCMakePath = path.join(testPath, 'CMakeLists.txt')
        fs.writeFileSync(testCMakePath, testCMake, 'utf-8')
      }
    }

    return `
✅ CMakeLists.txt ${action} com sucesso!

**Projeto:** ${projectName}
**Padrão C++:** ${standard}
**Testes:** ${testing ? 'Configurados' : 'Ignorados'}
**Bibliotecas detectadas:** ${detectedLibs.join(', ') || 'Nenhuma'}

**Arquivos gerados:**
- \`${path.relative(rootPath, rootCMakePath)}\`
${fs.existsSync(path.join(rootPath, 'src/CMakeLists.txt')) ? '- `src/CMakeLists.txt`' : ''}
${fs.existsSync(path.join(rootPath, 'tests/CMakeLists.txt')) ? '- `tests/CMakeLists.txt`' : ''}

> 💡 Execute \`cmake -B build -S .\` para configurar o projeto.
`
  } catch (error) {
    return `❌ Erro ao gerar CMake: ${error instanceof Error ? error.message : String(error)}`
  }
}

function generateRootCMake(
  projectName: string,
  standard: string,
  testing: boolean,
  hasTests: boolean,
  libs: string[]
): string {
  let cmake = `cmake_minimum_required(VERSION 3.16)
project(${projectName}
    VERSION 1.0.0
    DESCRIPTION "${projectName} - Projeto C++"
    LANGUAGES CXX
)

# Padrão C++
set(CMAKE_CXX_STANDARD ${standard})
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

# Opções de compilação
option(BUILD_SHARED_LIBS "Build shared libraries" OFF)
option(${projectName.toUpperCase()}_BUILD_TESTS "Build tests" ${testing ? 'ON' : 'OFF'})
option(${projectName.toUpperCase()}_BUILD_EXAMPLES "Build examples" OFF)

# Configurações de compilação
if(NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE Release)
endif()

set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

# Diretórios de includes
include_directories($\{CMAKE_CURRENT_SOURCE_DIR}/include)

`

  // Adicionar find_package para bibliotecas detectadas
  for (const lib of libs) {
    cmake += `find_package(${lib} REQUIRED)\n`
  }

  cmake += `
# Subdiretórios
add_subdirectory(src)
`

  if (testing && hasTests) {
    cmake += `
# Testes
if(${projectName.toUpperCase()}_BUILD_TESTS)
    enable_testing()
    add_subdirectory(tests)
endif()
`
  }

  cmake += `
# Instalação
include(GNUInstallDirs)
install(TARGETS $\{PROJECT_NAME}
    RUNTIME DESTINATION $\{CMAKE_INSTALL_BINDIR}
    LIBRARY DESTINATION $\{CMAKE_INSTALL_LIBDIR}
    ARCHIVE DESTINATION $\{CMAKE_INSTALL_LIBDIR}
)

install(DIRECTORY include/
    DESTINATION $\{CMAKE_INSTALL_INCLUDEDIR}
)
`

  return cmake
}

function generateSrcCMake(projectName: string, sources: string[]): string {
  const srcFiles = sources
    .filter(s => !s.includes('/test/') && !s.includes('/tests/'))
    .map(s => path.basename(s))
    .join('\n    ')

  return `add_library(\${PROJECT_NAME}
    ${srcFiles}
)

target_include_directories(\${PROJECT_NAME}
    PUBLIC
        $<BUILD_INTERFACE:\${CMAKE_CURRENT_SOURCE_DIR}/../include>
        $<INSTALL_INTERFACE:include>
)

target_compile_features(\${PROJECT_NAME} PUBLIC cxx_std_20)

# Exportar target
add_library(${projectName}::${projectName} ALIAS \${PROJECT_NAME})
`
}

function generateTestCMake(projectName: string): string {
  return `find_package(GTest REQUIRED)

# Coletar todos os arquivos de teste
file(GLOB TEST_SOURCES "*.cpp" "*.cxx" "*.cc")

add_executable(\${PROJECT_NAME}_tests
    \${TEST_SOURCES}
)

target_link_libraries(\${PROJECT_NAME}_tests
    PRIVATE
        \${PROJECT_NAME}
        GTest::gtest
        GTest::gtest_main
)

include(GoogleTest)
gtest_discover_tests(\${PROJECT_NAME}_tests)
`
}

async function readSampleFiles(rootPath: string, files: string[]): Promise<string> {
  let content = ''
  const sample = files.slice(0, 20)
  for (const f of sample) {
    try {
      const data = await fs.promises.readFile(path.join(rootPath, f), 'utf-8')
      content += data + '\n'
    } catch {
      // ignora
    }
  }
  return content
}

function detectLibraries(content: string): string[] {
  const libs: string[] = []
  const patterns: Record<string, RegExp> = {
    'Boost': /#include\s+<boost\//,
    'OpenSSL': /#include\s+<openssl\//,
    'Threads': /#include\s+<thread>/,
    'ZLIB': /#include\s+<zlib\.h>/,
    'CURL': /#include\s+<curl\//,
    'Protobuf': /#include\s+<google\/protobuf\//,
    'gRPC': /#include\s+<grpc\//,
    'OpenCV': /#include\s+<opencv\//,
    'Qt5': /#include\s+<Q[A-Z]/,
    'fmt': /#include\s+<fmt\//,
    'spdlog': /#include\s+<spdlog\//,
    'nlohmann_json': /#include\s+<nlohmann\/json\.hpp>/,
    'Eigen3': /#include\s+<Eigen\//,
    'SQLite3': /#include\s+<sqlite3\.h>/,
  }

  for (const [name, pattern] of Object.entries(patterns)) {
    if (pattern.test(content)) {
      libs.push(name)
    }
  }

  return libs
}
