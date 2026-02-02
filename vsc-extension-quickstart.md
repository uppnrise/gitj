# GitJ Extension - Developer Guide

## What's in the folder

* This folder contains all of the files necessary for the GitJ extension.
* `package.json` - Extension manifest with commands, views, and configuration.
* `src/extension.ts` - Entry point that initializes all providers and registers commands.
* `src/commands.ts` - Command registry with all Git operations.
* `src/services/gitService.ts` - Git CLI wrapper service.
* `src/features/` - Feature-specific modules:
  * `blame/blameController.ts` - Git blame annotations
  * `branches/branchTreeProvider.ts` - Branch tree view with folder grouping
  * `log/logViewProvider.ts` - Git log webview with graph visualization
  * `history/fileHistoryProvider.ts` - File history tree view
* `src/utils/` - Utility functions (formatters, command helpers)
* `src/constants.ts` - Shared constants (colors, settings, graph config)
* `src/test/` - Unit tests (213 tests)

## Setup

* install the recommended extensions (amodio.tsl-problem-matcher, ms-vscode.extension-test-runner, and dbaeumer.vscode-eslint)


## Get up and running straight away

* Press `F5` to open a new window with your extension loaded.
* Run your command from the command palette by pressing (`Ctrl+Shift+P` or `Cmd+Shift+P` on Mac) and typing `GitJ`.
* The Git panel will appear in the Activity Bar with branch tree, log view, and file history.
* Use `Ctrl+Alt+A` (or `Cmd+Alt+A` on Mac) to toggle blame annotations.
* Set breakpoints in your code to debug the extension.
* Find output from your extension in the debug console.

## Make changes

* You can relaunch the extension from the debug toolbar after changing code.
* You can also reload (`Ctrl+R` or `Cmd+R` on Mac) the VS Code window with your extension to load your changes.

## Run tests

There are **213 unit tests** covering all major functionality.

### From Command Line
```bash
npm test          # Run all tests
npm run lint      # Check for code quality issues
npm run compile   # Compile TypeScript
```

### From VS Code
* Install the [Extension Test Runner](https://marketplace.visualstudio.com/items?itemName=ms-vscode.extension-test-runner)
* Run the "watch" task via the **Tasks: Run Task** command
* Open the Testing view from the activity bar and click "Run Tests"
* Use hotkey `Ctrl/Cmd + ; A` to run all tests

### Test Files
All test files are in `src/test/` with the pattern `*.test.ts`:
* `extension.test.ts` - Extension activation
* `gitService.test.ts` - Git CLI wrapper
* `commands.test.ts` - Command handlers
* `blameController.test.ts` - Blame annotations
* `branchTreeProvider.test.ts` - Branch tree view
* `logViewProvider.test.ts` - Git log webview
* `fileHistoryProvider.test.ts` - File history
* `formatters.test.ts` - Utility formatters
* `commandHelpers.test.ts` - Command utilities
* `constants.test.ts` - Shared constants

## Available npm scripts

```bash
npm run compile       # Compile TypeScript and bundle
npm run watch         # Watch mode for development
npm run lint          # Run ESLint
npm run check-types   # TypeScript type checking
npm test              # Run all unit tests
```

## Go further

* Reduce the extension size and improve the startup time by [bundling your extension](https://code.visualstudio.com/api/working-with-extensions/bundling-extension).
* [Publish your extension](https://code.visualstudio.com/api/working-with-extensions/publishing-extension) on the VS Code extension marketplace.
* Automate builds by setting up [Continuous Integration](https://code.visualstudio.com/api/working-with-extensions/continuous-integration).


