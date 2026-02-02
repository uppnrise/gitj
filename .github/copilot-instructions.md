# JetBrains-Style Git GUI Extension for VS Code

## Project Overview
This VS Code extension replicates JetBrains IDE's Git GUI experience, providing familiar tools for developers transitioning from JetBrains to VS Code.

## Key Features
- **Git Log View**: Webview with branch graph visualization, commit details panel, side-by-side diff
- **Git Blame**: JetBrains-Style inline annotations with hover details
- **Branch Management**: TreeView with folder grouping (feature/, bugfix/), local/remote/tags
- **File History**: Per-file commit history with auto-update
- **Favorites**: Star branches for quick access (persisted in workspaceState)
- **Enhanced Branch Dropdown**: Hierarchical selector with favorites, local, remote sections
- **Repository Name Display**: Shows repo name in commit details

## Tech Stack
- TypeScript 5.9.3 with strict type checking
- VS Code Extension API 1.108.1+
- Git CLI integration via child_process.spawn (shell: false for Windows compatibility)
- Webview for Git Log UI
- TreeView for Branches and File History
- TextDocumentContentProvider for read-only diff views
- esbuild for bundling

## Project Structure
```
src/
├── extension.ts              # Entry point
├── commands.ts               # Command registry
├── constants.ts              # Shared constants (GIT_CONSTANTS, UI_CONSTANTS, GRAPH_CONSTANTS, COLORS)
├── services/gitService.ts    # Git CLI wrapper
├── features/
│   ├── blame/blameController.ts
│   ├── branches/branchTreeProvider.ts
│   ├── log/logViewProvider.ts
│   └── history/fileHistoryProvider.ts
├── utils/
│   ├── formatters.ts         # Date/string formatting
│   └── commandHelpers.ts     # Command utilities
└── test/                     # 213 unit tests
```

## Development Guidelines
- Extract magic numbers to constants.ts
- Use proper TypeScript interfaces (no inline types)
- Remove unused imports and methods
- Add return type annotations to all functions
- Use spawn() with shell: false to avoid Windows CMD issues
- Follow VS Code extension best practices
- Comprehensive error handling with getErrorMessage()

## Commands
```bash
npm install       # Install dependencies
npm run compile   # Compile and bundle
npm run watch     # Watch mode
npm run lint      # ESLint check
npm test          # Run 213 unit tests
F5                # Launch Extension Development Host
```

## Testing
- 213 unit tests covering all features
- Test files: `src/test/*.test.ts`
- Run with: `npm test`

## Code Quality
- ESLint with no warnings
- TypeScript strict mode
- All constants centralized
- Clean architecture with separation of concerns


