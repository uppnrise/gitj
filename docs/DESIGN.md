# GitJ GUI Extension for VS Code - Design Document

## Table of Contents
1. [Executive Summary](#executive-summary)
2. [Project Overview](#project-overview)
3. [Target Audience](#target-audience)
4. [Feature Specifications](#feature-specifications)
5. [Architecture](#architecture)
6. [UI/UX Design](#uiux-design)
7. [Technical Implementation](#technical-implementation)
8. [API Reference](#api-reference)
9. [Future Roadmap](#future-roadmap)

---

## Executive Summary

This VS Code extension replicates the JetBrains IDE Git GUI experience, providing a familiar and powerful interface for developers transitioning from JetBrains IDEs to Visual Studio Code. The extension focuses on three core areas: **Git Log visualization**, **Blame annotations**, and **Branch management**.

---

## Project Overview

### Problem Statement
Developers who have used JetBrains IDE for years are accustomed to its powerful Git GUI tools. When transitioning to VS Code, they often find the built-in Git support lacking compared to JetBrains's comprehensive tooling. This creates friction and reduces productivity.

### Solution
A VS Code extension that brings JetBrains's Git GUI experience to VS Code, including:
- Interactive branch graph visualization
- Inline blame annotations with JetBrains-style formatting
- Comprehensive branch management with visual hierarchy
- File history tracking with commit details
- Context-aware operations (checkout, merge, rebase, cherry-pick)

### Goals
1. **Zero learning curve** for JetBrains users
2. **Native VS Code integration** using standard APIs
3. **Performance** on large repositories (1000+ commits)
4. **Familiarity** in visual design and interaction patterns

---

## Target Audience

### Primary Users
- **JetBrains IDE refugees**: Developers transitioning from JetBrains IDEs
- **Power Git users**: Those who prefer GUI over CLI for complex operations
- **Team leads/reviewers**: Who need to review commit history frequently

### User Personas

#### Persona 1: The JetBrains Veteran
- **Name**: Maria, Senior Developer
- **Background**: 8 years using JetBrains IDE, recently moved to VS Code for a new project
- **Pain Points**: Misses the Git log view, blame annotations, and branch graph
- **Needs**: Familiar interface to maintain productivity

#### Persona 2: The Visual Reviewer
- **Name**: Alex, Tech Lead
- **Background**: Reviews PRs daily, needs to understand commit history quickly
- **Pain Points**: CLI git log is hard to parse for complex histories
- **Needs**: Visual branch graph, quick access to commit details

---

## Feature Specifications

### 1. Git Log View (Webview)

#### Description
An interactive commit history view with branch visualization, filtering, and context actions.

#### JetBrains Reference
![GitJ Log](docs/gitj-log-reference.png)

#### Features
| Feature | Description | Priority | Status |
|---------|-------------|----------|--------|
| Commit List | Scrollable list of commits with hash, message, author, date | P0 | ✅ Done |
| Branch Graph | Visual representation of branch structure with colors | P0 | ✅ Done |
| Filtering | Filter by branch, author, date range, search text | P0 | ✅ Done |
| Context Menu | Checkout, cherry-pick, revert, copy hash | P0 | ✅ Done |
| Commit Details | Show changed files and diff on selection | P1 | ✅ Done |
| Ref Labels | Show branch/tag names on commits | P0 | ✅ Done |
| Side-by-Side Diff | Double-click files to see changes | P1 | ✅ Done |
| Favorite Branches | Star branches for quick access | P1 | ✅ Done |
| Enhanced Dropdown | Hierarchical branch selector with sections | P1 | ✅ Done |
| Repository Name | Show repo name in details panel | P2 | ✅ Done |
| Multi-select | Select multiple commits for operations | P2 | 🔜 Planned |

#### UI Specification

```
┌─────────────────────────────────────────────────────────────────┐
│ Branch: [All branches ▼] Search: [________] User: [______]      │
│ Date: [From] - [To]                               [↻ Refresh]   │
├─────────────────────────────────────────────────────────────────┤
│ Graph │ Hash    │ Message                  │ Author   │ Date    │
├───────┼─────────┼──────────────────────────┼──────────┼─────────┤
│  ●    │ e39f7d9 │ [IDL-23797] Update jar.. │ copilot  │ 12:11   │
│  │    │         │ [master] [origin/master] │          │         │
│  ●    │ abc1234 │ Fix broken links...      │ john     │ 09:36   │
│  │\   │         │                          │          │         │
│  ● \  │ def5678 │ Add documentation...     │ jane     │ 09:14   │
│  │  ● │ 789abc0 │ Upgrade log4j-core...    │ copilot  │ 09:13   │
│  │ /  │         │                          │          │         │
│  ●    │ initial │ Initial plan             │ copilot  │ 09:09   │
└───────┴─────────┴──────────────────────────┴──────────┴─────────┘
```

#### Graph Visualization Colors
| Element | Color | Hex Code |
|---------|-------|----------|
| Primary Branch | Green | `#4CAF50` |
| Feature Branch | Blue | `#2196F3` |
| Remote Branch | Purple | `#9C27B0` |
| Merge Commit | Orange | `#FF9800` |
| Conflict | Red | `#E91E63` |

---

### 2. Git Blame Annotations

#### Description
Inline annotations showing author, date, and commit info for each line, styled like JetBrains IDE.

#### JetBrains Reference
![GitJ Blame](docs/gitj-blame-reference.png)

#### Features
| Feature | Description | Priority |
|---------|-------------|----------|
| Inline Annotations | Show date + author in left gutter | P0 |
| Hover Details | Full commit info on hover | P0 |
| Toggle Command | Ctrl+Alt+A to toggle | P0 |
| Line Highlighting | Highlight current line's blame info | P1 |
| Navigate to Commit | Click to view full commit | P1 |
| Color Coding | Different colors for different authors | P2 |

#### Annotation Format
```
┌────────────────────────────────────────────────────────────────┐
│ Date        Author               │ Code                        │
├────────────────────────────────────────────────────────────────┤
│ 28.11.2022  Christoph Möhring    │ public class DatabaseFacade │
│ 28.11.2022  Christoph Möhring    │ {                           │
│ 10.01.2023  Christoph Möhring    │   private final Database... │
│ 15.05.2023  Oliver Rodenhagen    │   private static final...   │
│ 28.11.2022  Christoph Möhring    │                             │
│ 28.11.2022  Christoph Möhring    │   public DatabaseFacade()   │
└────────────────────────────────────────────────────────────────┘
```

#### Hover Tooltip Content
```markdown
**Christoph Möhring** <christoph@example.com>

📅 November 28, 2022 at 14:35

🔗 `abc12345`

---

Add DatabaseFacade implementation

[Show Commit]
```

---

### 3. Branch Management Panel (TreeView)

#### Description
A hierarchical view of all branches (local, remote, tags) with automatic folder grouping and quick actions.

#### JetBrains Reference
![JetBrains Branches](docs/JetBrains-branches-reference.png)

#### Features
| Feature | Description | Status |
|---------|-------------|--------|
| Hierarchical Tree | Local, Remote, Tags categories | ✅ Done |
| Folder Grouping | Auto-group branches by `/` separator | ✅ Done |
| Current Branch Indicator | Star icon for current branch | ✅ Done |
| Tracking Info | Show ahead/behind counts | ✅ Done |
| Context Actions | Checkout, merge, rebase, delete | ✅ Done |
| Remote Support | View and checkout remote branches | ✅ Done |

#### Structure (with Folder Grouping)
```
📁 Git
├── ⭐ HEAD (Current Branch)
│   └── master
├── 📁 Local
│   ├── ✓ master (current) ↑1 ↓2
│   ├── 📁 feature/
│   │   ├── login-page
│   │   └── dashboard
│   ├── 📁 bugfix/
│   │   └── memory-leak
│   └── develop
├── 📁 Remote
│   ├── 📁 origin/
│   │   ├── master
│   │   └── develop
│   └── 📁 upstream/
│       └── main
└── 📁 Tags
    ├── 🏷 v1.0.0
    └── 🏷 v2.0.0
```

#### Context Menu Actions
| Action | Availability | Description |
|--------|--------------|-------------|
| Checkout | All branches | Switch to this branch |
| Merge into Current | Non-current branches | Merge branch into current |
| Rebase Current onto | Non-current branches | Rebase current onto this branch |
| Delete | Local non-current | Delete local branch |
| Compare with Current | All branches | Open diff view |
| Push | Local with remote | Push to remote |
| Pull | Local with tracking | Pull from remote |

---

### 4. File History View (TreeView)

#### Description
Shows commit history for the currently active file.

#### Features
| Feature | Description | Priority |
|---------|-------------|----------|
| File Tracking | Auto-update when active file changes | P0 |
| Commit List | Show all commits affecting the file | P0 |
| Diff View | Show changes for selected commit | P1 |
| Blame Integration | Navigate to blame view | P2 |

#### Structure
```
📁 File History
├── 📄 DatabaseFacade.java (15 commits)
│   ├── 🔗 abc1234 - Add validation logic
│   │   └── Christoph Möhring • 28.11.2022
│   ├── 🔗 def5678 - Refactor error handling
│   │   └── Oliver Rodenhagen • 15.05.2023
│   └── 🔗 789abc0 - Initial implementation
│       └── Christoph Möhring • 01.11.2022
```

---

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        VS Code Extension                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │   Commands   │  │   TreeViews  │  │   Webviews   │          │
│  │              │  │              │  │              │          │
│  │ • toggleBlame│  │ • Branches   │  │ • Git Log    │          │
│  │ • checkout   │  │ • File Hist  │  │              │          │
│  │ • merge      │  │              │  │              │          │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘          │
│         │                 │                 │                   │
│         └────────────────┬┴─────────────────┘                   │
│                          │                                      │
│  ┌───────────────────────▼───────────────────────────────────┐ │
│  │                     GitService                             │ │
│  │                                                            │ │
│  │  • getLog()        • getBlame()       • getBranches()     │ │
│  │  • checkout()      • merge()          • rebase()          │ │
│  │  • cherryPick()    • revert()         • getFileHistory()  │ │
│  └───────────────────────┬───────────────────────────────────┘ │
│                          │                                      │
├──────────────────────────┼──────────────────────────────────────┤
│                          ▼                                      │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │                     Git CLI                                │ │
│  │                                                            │ │
│  │  git log | git blame | git branch | git checkout | etc.   │ │
│  └───────────────────────────────────────────────────────────┘ │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Component Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                          extension.ts                            │
│                         (Entry Point)                            │
├─────────────────────────────────────────────────────────────────┤
│                              │                                   │
│              ┌───────────────┼───────────────┐                  │
│              ▼               ▼               ▼                  │
│    ┌─────────────┐  ┌─────────────┐  ┌─────────────┐           │
│    │ BlameController│ │BranchTreeProvider│ │LogViewProvider│       │
│    └──────┬──────┘  └──────┬──────┘  └──────┬──────┘           │
│           │                │                │                   │
│           └────────────────┼────────────────┘                   │
│                            ▼                                     │
│                   ┌─────────────┐                                │
│                   │  GitService │                                │
│                   └─────────────┘                                │
└─────────────────────────────────────────────────────────────────┘
```

### File Structure

```
gitj/
├── src/
│   ├── extension.ts              # Entry point
│   ├── commands.ts               # Command registrations
│   ├── constants.ts              # Shared constants (colors, settings)
│   ├── services/
│   │   └── gitService.ts         # Git CLI wrapper
│   ├── features/
│   │   ├── blame/
│   │   │   └── blameController.ts    # Blame annotations
│   │   ├── branches/
│   │   │   └── branchTreeProvider.ts # Branch tree with folder grouping
│   │   ├── log/
│   │   │   └── logViewProvider.ts    # Git log webview with graph
│   │   └── history/
│   │       └── fileHistoryProvider.ts # File history tree
│   ├── utils/
│   │   ├── formatters.ts         # Date/string formatters
│   │   └── commandHelpers.ts     # Command utility functions
│   └── test/
│       ├── extension.test.ts     # Extension activation tests
│       ├── gitService.test.ts    # Git service tests
│       ├── commands.test.ts      # Command tests
│       ├── blameController.test.ts
│       ├── branchTreeProvider.test.ts
│       ├── logViewProvider.test.ts
│       ├── fileHistoryProvider.test.ts
│       ├── formatters.test.ts
│       ├── commandHelpers.test.ts
│       └── constants.test.ts     # 213 tests total
├── resources/
│   ├── git-icon.svg
│   └── branch.svg
├── docs/
│   └── DESIGN.md
├── package.json
├── tsconfig.json
├── esbuild.js
├── eslint.config.mjs
└── README.md
```

---

## UI/UX Design

### Color Palette

| Usage | Light Theme | Dark Theme | High Contrast |
|-------|-------------|------------|---------------|
| Current Branch | `#4CAF50` | `#4CAF50` | `#00FF00` |
| Local Branch | `#2196F3` | `#2196F3` | `#00BFFF` |
| Remote Branch | `#9C27B0` | `#9C27B0` | `#FF00FF` |
| Tag | `#FF9800` | `#FF9800` | `#FFA500` |
| Blame Text | `#888888` | `#888888` | `#FFFFFF` |

### Keyboard Shortcuts

| Action | Windows/Linux | macOS |
|--------|---------------|-------|
| Toggle Blame | `Ctrl+Alt+A` | `Cmd+Alt+A` |
| Show Git Log | `Ctrl+Alt+L` | `Cmd+Alt+L` |
| Refresh | `F5` | `F5` |

### Accessibility

- All interactive elements have proper ARIA labels
- High contrast theme support
- Keyboard navigation for all operations
- Screen reader compatible tree views

---

## Technical Implementation

### Git Service Methods

```typescript
interface GitService {
  // Repository Info
  isGitRepository(): Promise<boolean>;
  getCurrentBranch(): Promise<string>;
  
  // Branches
  getBranches(): Promise<GitBranch[]>;
  checkout(branch: string): Promise<void>;
  createBranch(name: string, startPoint?: string): Promise<void>;
  deleteBranch(name: string, force?: boolean): Promise<void>;
  
  // Log & History
  getLog(options: LogOptions): Promise<GitCommit[]>;
  getFileHistory(filePath: string): Promise<GitCommit[]>;
  getCommitDetails(hash: string): Promise<CommitDetails>;
  
  // Blame
  getBlame(filePath: string): Promise<GitBlameInfo[]>;
  
  // Operations
  merge(branch: string): Promise<void>;
  rebase(branch: string): Promise<void>;
  cherryPick(hash: string): Promise<void>;
  revert(hash: string): Promise<void>;
  
  // Remote
  fetch(): Promise<void>;
  pull(): Promise<void>;
  push(): Promise<void>;
}
```

### Data Models

```typescript
interface GitCommit {
  hash: string;
  shortHash: string;
  author: string;
  authorEmail: string;
  date: Date;
  message: string;
  parents: string[];
  refs: string[];
}

interface GitBranch {
  name: string;
  isRemote: boolean;
  isCurrent: boolean;
  upstream?: string;
  ahead?: number;
  behind?: number;
  lastCommit?: string;
}

interface GitBlameInfo {
  hash: string;
  author: string;
  authorEmail: string;
  date: Date;
  lineNumber: number;
  content: string;
  summary: string;
}
```

### Performance Considerations

1. **Lazy Loading**: Load commits in batches of 100
2. **Caching**: Cache blame data per file until save
3. **Debouncing**: Debounce filter inputs (300ms)
4. **Virtual Scrolling**: Use virtual list for 1000+ commits
5. **Background Fetching**: Fetch remote branches in background

---

## API Reference

### Commands

| Command ID | Title | Description |
|------------|-------|-------------|
| `gitj.showLog` | Show Git Log | Open the Git log view |
| `gitj.toggleBlame` | Toggle Git Blame | Toggle blame annotations |
| `gitj.showFileHistory` | Show File History | Show history for current file |
| `gitj.checkout` | Checkout Branch | Switch to selected branch |
| `gitj.createBranch` | Create Branch | Create a new branch |
| `gitj.deleteBranch` | Delete Branch | Delete selected branch |
| `gitj.mergeBranch` | Merge Branch | Merge into current branch |
| `gitj.rebaseBranch` | Rebase onto Branch | Rebase current branch |
| `gitj.cherryPick` | Cherry Pick | Apply selected commit |
| `gitj.revertCommit` | Revert Commit | Revert selected commit |
| `gitj.fetch` | Fetch | Fetch from all remotes |
| `gitj.pull` | Pull | Pull from remote |
| `gitj.push` | Push | Push to remote |

### Configuration

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `JetBrainsGit.blame.enabled` | boolean | `false` | Enable blame by default |
| `JetBrainsGit.blame.dateFormat` | string | `DD.MM.YYYY` | Date format for blame |
| `JetBrainsGit.log.maxCommits` | number | `1000` | Max commits in log |
| `JetBrainsGit.log.showGraph` | boolean | `true` | Show branch graph |
| `JetBrainsGit.colors.currentBranch` | string | `#4CAF50` | Current branch color |
| `JetBrainsGit.colors.remoteBranch` | string | `#9C27B0` | Remote branch color |
| `JetBrainsGit.colors.localBranch` | string | `#2196F3` | Local branch color |
| `JetBrainsGit.colors.tag` | string | `#FF9800` | Tag color |

---

## Future Roadmap

### Phase 1 (MVP) ✅ Complete
- [x] Basic Git log view with commit list
- [x] Branch graph visualization with color-coded lanes
- [x] Blame annotations with JetBrains-style formatting
- [x] Branch tree view with local/remote/tags
- [x] Folder grouping for branches (feature/, bugfix/, etc.)
- [x] Basic operations (checkout, merge, rebase, delete)
- [x] File history view with auto-update
- [x] Side-by-side diff view for file changes
- [x] Enhanced branch dropdown with favorites
- [x] Repository name display in commit details
- [x] 213 unit tests with comprehensive coverage

### Phase 2 (Enhanced)
- [ ] Interactive branch graph visualization
- [ ] Multi-repository support
- [ ] Stash management
- [ ] Interactive rebase UI
- [ ] Conflict resolution helper

### Phase 3 (Advanced)
- [ ] GitHub/GitLab integration (PR info in log)
- [ ] Git hooks management
- [ ] Submodule support
- [ ] Worktree management
- [ ] Custom graph colors per branch

### Phase 4 (Polish)
- [ ] Performance optimization for large repos
- [ ] Theme synchronization with JetBrains
- [ ] Keyboard shortcut customization
- [ ] Extension settings sync

---

## Appendix

### A. JetBrains Feature Comparison

| Feature | JetBrains | This Extension |
|---------|----------|----------------|
| Git Log | ✅ | ✅ |
| Branch Graph | ✅ | ✅ |
| Blame Annotations | ✅ | ✅ |
| Branch Management | ✅ | ✅ |
| Folder Grouping | ✅ | ✅ |
| Favorite Branches | ✅ | ✅ |
| File History | ✅ | ✅ |
| Side-by-Side Diff | ✅ | ✅ |
| Repository Name | ✅ | ✅ |
| Interactive Rebase | ✅ | 🔜 Phase 2 |
| Stash Management | ✅ | 🔜 Phase 2 |
| Conflict Resolution | ✅ | 🔜 Phase 2 |
| GitHub Integration | ✅ | 🔜 Phase 3 |

### B. Technical Dependencies

| Dependency | Purpose |
|------------|---------|
| VS Code API | Extension framework |
| Node.js child_process | Git CLI execution |
| Webview API | Complex UI (log view) |
| TreeView API | Hierarchical views |
| TextEditor Decorations | Blame annotations |

---

*Document Version: 1.0*  
*Last Updated: February 2, 2026*  
*Author: GitJ Extension Team*


