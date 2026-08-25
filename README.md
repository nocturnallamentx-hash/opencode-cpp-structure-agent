# C++ Project Structure Agent

A specialized agent for analyzing, validating, and optimizing C++ project architectures within the OpenCode ecosystem.

> **Published on NPM:** `opencode-cpp-structure-agent`

## Overview

Enterprise-grade C++ project analysis and structural optimization tool designed for large-scale codebases and architectural excellence.

## Features

| Tool | Description |
|------|-------------|
| `cpp_analyze_structure` | Comprehensive project structure analysis with actionable recommendations |
| `cpp_generate_cmake` | Automated CMakeLists.txt generation with complete build configuration |
| `cpp_organize_includes` | Include directive optimization and deduplication |
| `cpp_suggest_refactoring` | Structural refactoring recommendations (namespaces, dependencies, interfaces) |
| `cpp_validate_structure` | Validation against modern C++ best practices and architectural standards |

## Requirements

- **Node.js** >= 18
- **NPM** >= 9
- **OpenCode** >= 1.0

## Installation

### Via NPM (Recommended)

```bash
npm install -g opencode-cpp-structure-agent
```

Or project-specific installation:

```bash
npm install opencode-cpp-structure-agent
```

## Configuration

Configure in `~/.opencode/config.json` or `.opencode/config.json`:

```json
{
  "plugins": [
    "opencode-cpp-structure-agent"
  ]
}
```

## Usage

### Analyze Project Structure
```
/cpp_analyze_structure path="." depth=5
```

### Generate CMakeLists.txt
```
/cpp_generate_cmake standard=20 testing=true
```

### Organize Includes
```
/cpp_organize_includes path="src/" dry_run=false
```

### Suggest Refactoring
```
/cpp_suggest_refactoring focus=all
```

### Validate Structure
```
/cpp_validate_structure strict=true
```

## Development

```bash
# Install dependencies
npm install

# Development mode (watch)
npm run dev

# Build
npm run build
```

## Architecture

```
opencode-cpp-structure-agent/
├── dist/                    # Compiled output
│   ├── index.js
│   ├── index.d.ts
│   └── tools/
├── src/
│   ├── index.ts             # Plugin entry point
│   ├── tools/
│   │   ├── analyze-structure.ts
│   │   ├── generate-cmake.ts
│   │   ├── organize-includes.ts
│   │   ├── suggest-refactoring.ts
│   │   └── validate-structure.ts
│   └── skills/
│       └── cpp-architect.md # C++ Architect skill
├── package.json
├── tsconfig.json
├── .npmignore
└── README.md
```

## Contributing

Contributions welcome. Priority areas:
- Extended build system support (Meson, Bazel, xmake)
- Cyclomatic complexity analysis
- Code smell detection
- clang-tidy/clang-format integration
- Monorepo support

## License

MIT

---

For issues and feature requests, see [Issues](https://github.com/nocturnallamentx-hash/opencode-cpp-structure-agent/issues).
