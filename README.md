# GitJ - Git GUI for VS Code

Bring the power of JetBrains IDEA's Git GUI to Visual Studio Code. This extension provides a familiar interface for developers transitioning from JetBrains IDEs, featuring Git log visualization, blame annotations, and comprehensive branch management.

![GitJ Extension](docs/screenshot.png)

## ✨ Features

### 🌳 Branch Management Panel
- **Hierarchical View**: Local branches, remote branches, and tags organized in a tree
- **Folder Grouping**: Branches with `/` are automatically grouped into folders (e.g., `feature/`, `bugfix/`)
- **Current Branch Indicator**: Star icon marks your current branch
- **Tracking Info**: See ahead/behind status for tracked branches
- **Quick Actions**: Checkout, merge, rebase, and delete directly from the tree
- **Remote Integration**: View and checkout remote branches

### 📜 Git Log View
- **Interactive Commit History**: Scrollable list with commit details
- **Branch Graph**: Visual representation of branch structure
- **Enhanced Branch Dropdown**: Hierarchical branch selector with favorites, local, and remote sections
- **Favorite Branches**: Star branches for quick access (persisted across sessions)
- **Powerful Filtering**: Filter by branch, author, date range, or search text
- **Context Menu**: Checkout, cherry-pick, revert, and copy commit hash
- **Ref Labels**: See branch and tag names on commits
- **Side-by-Side Diff View**: Double-click files to see changes between commits
- **Repository Name Display**: Shows current repository in commit details panel

### 📝 Git Blame Annotations
- **JetBrains-Style Formatting**: Date and author in the left margin
- **Hover Details**: Full commit information on hover
- **Line Highlighting**: Highlight current line's blame info
- **Navigate to Commit**: Click to view full commit details

### 📂 File History
- **Per-File History**: View all commits affecting the current file
- **Auto-Update**: Automatically updates when you switch files
- **Quick Navigation**: Click to see commit details and diff

## 🚀 Getting Started

1. Install the extension
2. Open a Git repository in VS Code
3. Click the Git icon in the Activity Bar to open the GitJ panel
4. Use `Ctrl+Alt+A` (Cmd+Alt+A on Mac) to toggle blame annotations

## ⌨️ Keyboard Shortcuts

| Action | Windows/Linux | macOS |
|--------|---------------|-------|
| Toggle Blame | `Ctrl+Alt+A` | `Cmd+Alt+A` |
| Show Git Log | `Ctrl+Alt+L` | `Cmd+Alt+L` |

## ⚙️ Extension Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `gitJ.blame.enabled` | `false` | Enable blame annotations by default |
| `gitJ.blame.dateFormat` | `DD.MM.YYYY` | Date format for blame annotations |
| `gitJ.log.maxCommits` | `1000` | Maximum commits to show in log |
| `gitJ.log.showGraph` | `true` | Show branch graph in log view |
| `gitJ.colors.currentBranch` | `#4CAF50` | Color for current branch |
| `gitJ.colors.remoteBranch` | `#9C27B0` | Color for remote branches |
| `gitJ.colors.localBranch` | `#2196F3` | Color for local branches |
| `gitJ.colors.tag` | `#FF9800` | Color for tags |

## 📋 Commands

All commands are available from the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`):

- **GitJ: Show Git Log** - Open the Git log view
- **GitJ: Toggle Git Blame Annotations** - Toggle blame annotations on current file
- **GitJ: Show File History** - Show commit history for current file
- **GitJ: Checkout Branch** - Switch to a different branch
- **GitJ: Create Branch** - Create a new branch
- **GitJ: Delete Branch** - Delete a local branch
- **GitJ: Merge Branch** - Merge a branch into current
- **GitJ: Rebase onto Branch** - Rebase current branch
- **GitJ: Cherry Pick Commit** - Apply a specific commit
- **GitJ: Revert Commit** - Revert a specific commit
- **GitJ: Fetch** - Fetch from all remotes
- **GitJ: Pull** - Pull from remote
- **GitJ: Push** - Push to remote

## 🔧 Requirements

- VS Code 1.108.1 or higher
- Git installed and available in PATH
- A Git repository open in VS Code

## 📖 Documentation

For detailed design documentation, see [DESIGN.md](docs/DESIGN.md).

## 🐛 Known Issues

- Branch graph visualization is simplified compared to JetBrains
- Large repositories (10,000+ commits) may experience slower initial load

## 📝 Release Notes

### 0.0.1 (Initial Release)

- Git Log view with filtering and context actions
- Git Blame annotations with JetBrains-Style formatting
- Branch management panel with local/remote/tags
- File history view
- Checkout, merge, rebase, cherry-pick, and revert operations
- Keyboard shortcuts for common actions

---

## 🤝 Contributing

Contributions are welcome! Please read our contributing guidelines before submitting a PR.

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

---

**Enjoy!** 🎉

## Following extension guidelines

Ensure that you've read through the extensions guidelines and follow the best practices for creating your extension.

* [Extension Guidelines](https://code.visualstudio.com/api/references/extension-guidelines)

## Working with Markdown

You can author your README using Visual Studio Code. Here are some useful editor keyboard shortcuts:

* Split the editor (`Cmd+\` on macOS or `Ctrl+\` on Windows and Linux).
* Toggle preview (`Shift+Cmd+V` on macOS or `Shift+Ctrl+V` on Windows and Linux).
* Press `Ctrl+Space` (Windows, Linux, macOS) to see a list of Markdown snippets.

## For more information

* [Visual Studio Code's Markdown Support](http://code.visualstudio.com/docs/languages/markdown)
* [Markdown Syntax Reference](https://help.github.com/articles/markdown-basics/)

**Enjoy!**


