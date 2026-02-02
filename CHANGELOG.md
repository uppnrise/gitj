# Change Log

All notable changes to the "gitj" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

## [0.0.1] - 2026-02-02

### Added

#### Git Log View
- Interactive commit history with scrollable list
- Branch graph visualization with color-coded lanes
- Enhanced branch dropdown with hierarchical sections (Favorites, Local, Remote)
- Favorite branches feature with star toggle (persisted across sessions)
- Repository name display in commit details header
- Side-by-side diff view for file changes (double-click to open)
- Filtering by branch, author, date range, and search text
- Context menu with checkout, cherry-pick, revert, and copy hash actions
- Ref labels showing branch and tag names

#### Git Blame Annotations
- JetBrains-style inline annotations (date + author in left margin)
- Hover tooltips with full commit information
- Toggle with `Ctrl+Alt+A` / `Cmd+Alt+A`
- Line highlighting for current selection
- Click to navigate to commit details

#### Branch Management Panel
- Hierarchical tree view with Local/Remote/Tags categories
- Folder grouping for branches with `/` separators
- Current branch indicator with star icon
- Ahead/behind tracking status
- Quick actions: checkout, merge, rebase, delete
- Remote branch support

#### File History
- Per-file commit history view
- Auto-updates when switching files
- Quick navigation to commit details

#### Commands
- Checkout, create, delete, merge, rebase branches
- Cherry-pick, revert commits
- Fetch, pull, push remote operations

### Technical
- 213 unit tests with comprehensive coverage
- TypeScript with strict type checking
- ESLint with no warnings
- Constants extracted for maintainability
- Clean architecture with separation of concerns

