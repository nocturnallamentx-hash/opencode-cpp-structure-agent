# 🏗️ C++ Structure Agent para OpenCode

Plugin especialista em organização de estrutura de projetos C++ para o [OpenCode](https://opencode.ai).

> **Publicado no NPM:** `opencode-cpp-structure-agent`

## ✨ Funcionalidades

| Ferramenta | Descrição |
|-----------|-----------|
| `cpp_analyze_structure` | Analisa a estrutura completa do projeto e gera relatório com recomendações |
| `cpp_generate_cmake` | Gera/Atualiza CMakeLists.txt automaticamente com targets e dependências |
| `cpp_organize_includes` | Reorganiza diretivas `#include` eliminando duplicatas e ordenando corretamente |
| `cpp_suggest_refactoring` | Sugere refatorações estruturais (namespaces, dependências, interfaces) |
| `cpp_validate_structure` | Valida o projeto contra best practices C++ moderno |

## 🚀 Instalação no OpenCode

### Via NPM (recomendado)

No terminal do OpenCode ou no diretório do seu projeto:

```bash
# Instalação global no OpenCode
npm install -g opencode-cpp-structure-agent

# Ou no diretório do projeto
npm install opencode-cpp-structure-agent
```

Depois configure o plugin no `~/.opencode/config.json`:

```json
{
  "plugins": [
    "opencode-cpp-structure-agent"
  ]
}
```

Ou no `.opencode/config.json` do seu projeto:

```json
{
  "plugins": [
    "opencode-cpp-structure-agent"
  ]
}
```

Reinicie o OpenCode e o plugin estará ativo.

## 📖 Uso

Após instalação, as ferramentas estarão disponíveis automaticamente. Você pode invocá-las diretamente:

### Analisar estrutura
```
/cpp_analyze_structure path="." depth=5
```

### Gerar CMakeLists.txt
```
/cpp_generate_cmake standard=20 testing=true
```

### Organizar includes
```
/cpp_organize_includes path="src/" dry_run=false
```

### Sugerir refatorações
```
/cpp_suggest_refactoring focus=all
```

### Validar estrutura
```
/cpp_validate_structure strict=true
```

## 📦 Publicação no NPM (se quiser publicar você mesmo)

### 1. Preparar

```bash
# Edite package.json e atualize:
# - "name": "seu-nome-do-plugin" (ou deixe opencode-cpp-structure-agent)
# - "author": "Seu Nome <email>"
# - "repository": { "url": "seu-repo-git" }
```

### 2. Build

```bash
npm install
npm run build
```

### 3. Publicar

```bash
# Login no NPM (se ainda não estiver logado)
npm login

# Publicar
npm publish --access public
```

> **Dica:** Se for a primeira publicação, use `npm publish --access public`. Se for atualização, use `npm version patch` (ou minor/major) antes do publish.

## 🏛️ Arquitetura do Plugin

```
opencode-cpp-structure-agent/
├── dist/                         # Código compilado (vai pro NPM)
│   ├── index.js
│   ├── index.d.ts
│   └── tools/
├── src/
│   ├── index.ts                  # Entry point do plugin
│   ├── tools/
│   │   ├── analyze-structure.ts
│   │   ├── generate-cmake.ts
│   │   ├── organize-includes.ts
│   │   ├── suggest-refactoring.ts
│   │   └── validate-structure.ts
│   └── skills/
│       └── cpp-architect.md      # Skill do arquiteto C++
├── package.json
├── tsconfig.json
├── .npmignore
└── README.md
```

## 🔧 Desenvolvimento

```bash
# Instalar dependências
npm install

# Modo desenvolvimento (watch)
npm run dev

# Build
npm run build
```

## 📝 Requisitos

- [OpenCode](https://opencode.ai) >= 1.0
- Node.js >= 18
- NPM >= 9

## 🤝 Contribuição

Contribuições são bem-vindas! Áreas de melhoria:
- Suporte a outros build systems (Meson, Bazel, xmake)
- Análise de complexidade ciclomática
- Detecção de code smells
- Integração com clang-tidy/clang-format
- Suporte a monorepos

## 📄 Licença

MIT

---

**Desenvolvido para a comunidade C++ brasileira** 🇧🇷
