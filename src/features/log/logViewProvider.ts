import * as vscode from 'vscode';
import { GitService, GitCommit } from '../../services/gitService';
import { shortHash } from '../../utils/formatters';
import { getErrorMessage, GIT_CONSTANTS, GRAPH_CONSTANTS } from '../../constants';

/**
 * Content provider for read-only git file content at specific commits
 */
class GitFileContentProvider implements vscode.TextDocumentContentProvider {
    private _onDidChange = new vscode.EventEmitter<vscode.Uri>();
    readonly onDidChange = this._onDidChange.event;
    
    private _contentCache = new Map<string, string>();

    setContent(uri: vscode.Uri, content: string): void {
        this._contentCache.set(uri.toString(), content);
        this._onDidChange.fire(uri);
    }

    provideTextDocumentContent(uri: vscode.Uri): string {
        return this._contentCache.get(uri.toString()) || '';
    }

    clearCache(): void {
        this._contentCache.clear();
    }
}

// Singleton content provider for git file diffs
// The disposable is kept to prevent garbage collection but disposal happens when extension deactivates
let gitContentProvider: GitFileContentProvider | undefined;

function getGitContentProvider(): GitFileContentProvider {
    if (!gitContentProvider) {
        gitContentProvider = new GitFileContentProvider();
        // Register content provider - VS Code handles cleanup on extension deactivation
        vscode.workspace.registerTextDocumentContentProvider('git-readonly', gitContentProvider);
    }
    return gitContentProvider;
}

/**
 * Graph lane assignment for visualizing branch/merge relationships
 */
interface GraphLane {
    hash: string;
    color: number;
}

/**
 * Computed graph data for a single commit
 */
interface CommitGraphData {
    commit: GitCommit;
    lanes: (number | null)[];  // Color indices for each lane, null = empty
    dot: number;               // Lane index where the commit dot appears
    connections: GraphConnection[];
}

/**
 * Line connection between commits in the graph
 */
interface GraphConnection {
    fromLane: number;
    toLane: number;
    color: number;
    type: 'straight' | 'merge-left' | 'merge-right' | 'branch-left' | 'branch-right';
}

/**
 * Filter options for log view
 */
interface LogFilters {
    branch: string;
    author: string;
    search: string;
    since: string;
    until: string;
}

/**
 * Message from webview to extension
 */
interface WebviewMessage {
    command: string;
    hash?: string;
    ref?: string;
    parentHash?: string;
    branchName?: string;
    filters?: LogFilters;
}

/**
 * Computes the graph layout for a list of commits
 */
export function computeGraphLayout(commits: GitCommit[]): CommitGraphData[] {
    const result: CommitGraphData[] = [];
    const activeLanes: GraphLane[] = [];
    let colorCounter = 0;

    const getNextColor = (): number => {
        return (colorCounter++) % GRAPH_CONSTANTS.COLORS.length;
    };

    const findLaneByHash = (hash: string): number => {
        return activeLanes.findIndex(lane => lane.hash === hash);
    };

    const findFirstEmptyLane = (): number => {
        const emptyIndex = activeLanes.findIndex(lane => lane.hash === '');
        return emptyIndex >= 0 ? emptyIndex : activeLanes.length;
    };

    for (const commit of commits) {
        const connections: GraphConnection[] = [];
        let dotLane = findLaneByHash(commit.hash);
        
        // If this commit doesn't have a lane yet, assign one
        if (dotLane < 0) {
            dotLane = findFirstEmptyLane();
            if (dotLane >= activeLanes.length) {
                activeLanes.push({ hash: commit.hash, color: getNextColor() });
            } else {
                activeLanes[dotLane] = { hash: commit.hash, color: getNextColor() };
            }
        }

        const dotColor = activeLanes[dotLane].color;

        // Process parents
        const parents = commit.parents.filter(p => p.trim() !== '');
        
        if (parents.length === 0) {
            // Root commit - terminate lane
            activeLanes[dotLane] = { hash: '', color: -1 };
        } else if (parents.length === 1) {
            // Regular commit - pass lane to parent
            activeLanes[dotLane] = { hash: parents[0], color: dotColor };
            connections.push({
                fromLane: dotLane,
                toLane: dotLane,
                color: dotColor,
                type: 'straight'
            });
        } else {
            // Merge commit - handle multiple parents
            // First parent continues in current lane
            activeLanes[dotLane] = { hash: parents[0], color: dotColor };
            connections.push({
                fromLane: dotLane,
                toLane: dotLane,
                color: dotColor,
                type: 'straight'
            });

            // Other parents merge in
            for (let i = 1; i < parents.length; i++) {
                const parentHash = parents[i];
                let parentLane = findLaneByHash(parentHash);
                
                if (parentLane < 0) {
                    // Parent not yet visible, create a new lane
                    parentLane = findFirstEmptyLane();
                    if (parentLane >= activeLanes.length) {
                        activeLanes.push({ hash: parentHash, color: getNextColor() });
                    } else {
                        activeLanes[parentLane] = { hash: parentHash, color: getNextColor() };
                    }
                }

                connections.push({
                    fromLane: parentLane,
                    toLane: dotLane,
                    color: activeLanes[parentLane].color,
                    type: parentLane < dotLane ? 'merge-left' : 'merge-right'
                });
            }
        }

        // Build lane snapshot
        const lanes: (number | null)[] = activeLanes.map(lane => 
            lane.hash !== '' ? lane.color : null
        );

        result.push({
            commit,
            lanes,
            dot: dotLane,
            connections
        });

        // Compact empty lanes from the right
        while (activeLanes.length > 0 && activeLanes[activeLanes.length - 1].hash === '') {
            activeLanes.pop();
        }
    }

    return result;
}

export class LogViewProvider implements vscode.WebviewViewProvider {
    public static readonly viewType = 'gitj.log';
    private _view?: vscode.WebviewView;
    private _commits: GitCommit[] = [];
    private _currentBranch: string = '';
    private _favorites: Set<string> = new Set();
    private _filters: LogFilters = {
        branch: '',
        author: '',
        search: '',
        since: '',
        until: ''
    };

    constructor(
        private readonly _extensionUri: vscode.Uri,
        private readonly _gitService: GitService,
        private readonly _context?: vscode.ExtensionContext
    ) {
        _gitService.onDidChangeRepository(() => this.refresh());
        this._loadFavorites();
    }

    private _loadFavorites(): void {
        if (this._context) {
            const stored = this._context.workspaceState.get<string[]>('favoriteBranches', []);
            this._favorites = new Set(stored);
        }
    }

    private async _saveFavorites(): Promise<void> {
        if (this._context) {
            await this._context.workspaceState.update('favoriteBranches', Array.from(this._favorites));
        }
    }

    private async _toggleFavorite(branchName: string): Promise<void> {
        if (this._favorites.has(branchName)) {
            this._favorites.delete(branchName);
        } else {
            this._favorites.add(branchName);
        }
        await this._saveFavorites();
        await this._sendBranchList();
    }

    private async _sendBranchList(): Promise<void> {
        if (!this._view) {
            return;
        }
        
        try {
            const branches = await this._gitService.getBranches();
            const localBranches = branches.filter(b => !b.isRemote).map(b => b.name);
            const remoteBranches = branches.filter(b => b.isRemote).map(b => b.name);
            
            this._view.webview.postMessage({
                command: 'updateBranches',
                branches: {
                    local: localBranches,
                    remote: remoteBranches,
                    favorites: Array.from(this._favorites),
                    current: this._currentBranch
                }
            });
        } catch {
            // Silently fail - branch list is optional
        }
    }

    public setBranchFilter(branchName: string): void {
        this._filters.branch = branchName;
        this.refresh();
    }

    public async resolveWebviewView(
        webviewView: vscode.WebviewView,
        _context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken
    ): Promise<void> {
        this._view = webviewView;

        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [this._extensionUri]
        };

        webviewView.webview.html = this._getHtmlForWebview();

        webviewView.webview.onDidReceiveMessage(async (message) => {
            await this._handleMessage(message);
        });

        await this.refresh();
    }

    private async _handleMessage(message: WebviewMessage): Promise<void> {
        switch (message.command) {
            case 'refresh':
                await this.refresh();
                break;
            case 'filter':
                if (message.filters) {
                    this._filters = { ...this._filters, ...message.filters };
                }
                await this.refresh();
                break;
            case 'selectCommit':
                if (message.hash) {
                    await this._sendCommitDetails(message.hash);
                }
                break;
            case 'viewFile':
                if (message.hash) {
                    await this._viewFileAtCommit(message.hash, message.ref || '');
                }
                break;
            case 'diffFile':
                if (message.hash && message.ref) {
                    await this._showFileDiff(message.hash, message.parentHash || '', message.ref);
                }
                break;
            case 'checkout':
                if (message.ref) {
                    await this._checkout(message.ref);
                }
                break;
            case 'cherryPick':
                if (message.hash) {
                    await this._cherryPick(message.hash);
                }
                break;
            case 'revert':
                if (message.hash) {
                    await this._revert(message.hash);
                }
                break;
            case 'copyHash':
                if (message.hash) {
                    await vscode.env.clipboard.writeText(message.hash);
                    vscode.window.showInformationMessage(`Copied ${message.hash} to clipboard`);
                }
                break;
            case 'toggleFavorite':
                if (message.branchName) {
                    await this._toggleFavorite(message.branchName);
                }
                break;
            case 'getBranches':
                await this._sendBranchList();
                break;
        }
    }

    public async refresh(): Promise<void> {
        if (!this._view) {
            return;
        }

        try {
            this._currentBranch = await this._gitService.getCurrentBranch();
            this._commits = await this._gitService.getLog({
                branch: this._filters.branch || undefined,
                author: this._filters.author || undefined,
                search: this._filters.search || undefined,
                since: this._filters.since || undefined,
                until: this._filters.until || undefined
            });

            // Compute graph layout
            const graphData = computeGraphLayout(this._commits);

            // Get repository name
            const repoName = this._gitService.getRepositoryName();

            this._view.webview.postMessage({
                command: 'updateLog',
                graphData: graphData.map(g => ({
                    commit: g.commit,
                    lanes: g.lanes,
                    dot: g.dot,
                    connections: g.connections
                })),
                currentBranch: this._currentBranch,
                repoName
            });

            // Also send branch list for dropdown
            await this._sendBranchList();
        } catch (error) {
            const errorMsg = getErrorMessage(error as Error);
            vscode.window.showErrorMessage(`Failed to get git log: ${errorMsg}`);
        }
    }

    private async _sendCommitDetails(hash: string): Promise<void> {
        try {
            const details = await this._gitService.getCommitDetails(hash);
            const files = await this._gitService.getCommitFiles(hash);
            const repoName = this._gitService.getRepositoryName();
            
            this._view?.webview.postMessage({
                command: 'showDetails',
                details: {
                    hash: details.commit.hash,
                    shortHash: details.commit.shortHash,
                    author: details.commit.author,
                    authorEmail: details.commit.authorEmail,
                    date: details.commit.date,
                    message: details.commit.message,
                    parents: details.commit.parents,
                    refs: details.commit.refs,
                    files,
                    repoName
                }
            });
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to get commit details: ${getErrorMessage(error as Error)}`);
        }
    }

    private async _showFileDiff(hash: string, parentHash: string, filePath: string): Promise<void> {
        try {
            const fileName = filePath.split('/').pop() || filePath;
            const contentProvider = getGitContentProvider();
            
            // Get the file content at the current commit
            let newContent = '';
            try {
                newContent = await this._gitService.getFileAtCommit(hash, filePath);
            } catch {
                // File might be newly added, so no content at parent
                newContent = '';
            }

            // Get the file content at the parent commit (before the change)
            let oldContent = '';
            if (parentHash) {
                try {
                    oldContent = await this._gitService.getFileAtCommit(parentHash, filePath);
                } catch {
                    // File might not exist in parent (new file)
                    oldContent = '';
                }
            }

            // Create read-only URIs with language extension for syntax highlighting
            const shortOldHash = parentHash ? parentHash.substring(0, GIT_CONSTANTS.SHORT_HASH_LENGTH) : 'empty';
            const shortNewHash = hash.substring(0, GIT_CONSTANTS.SHORT_HASH_LENGTH);
            
            // Include the original extension in the URI path for language detection
            const oldUri = vscode.Uri.parse(`git-readonly:/${shortOldHash}/${filePath}`);
            const newUri = vscode.Uri.parse(`git-readonly:/${shortNewHash}/${filePath}`);

            // Set content in the provider
            contentProvider.setContent(oldUri, oldContent);
            contentProvider.setContent(newUri, newContent);

            // Open the read-only documents
            const oldDoc = await vscode.workspace.openTextDocument(oldUri);
            const newDoc = await vscode.workspace.openTextDocument(newUri);

            // Use VS Code's diff command
            const title = `${fileName} (${shortOldHash} ↔ ${shortNewHash})`;
            
            await vscode.commands.executeCommand('vscode.diff', oldDoc.uri, newDoc.uri, title);
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to show diff: ${getErrorMessage(error as Error)}`);
        }
    }

    private async _viewFileAtCommit(hash: string, filePath: string): Promise<void> {
        try {
            const contentProvider = getGitContentProvider();
            const content = await this._gitService.getFileAtCommit(hash, filePath);
            const shortHashStr = hash.substring(0, GIT_CONSTANTS.SHORT_HASH_LENGTH);
            
            // Create read-only URI
            const uri = vscode.Uri.parse(`git-readonly:/${shortHashStr}/${filePath}`);
            contentProvider.setContent(uri, content);
            
            const doc = await vscode.workspace.openTextDocument(uri);
            await vscode.window.showTextDocument(doc, { preview: true });
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to view file: ${getErrorMessage(error as Error)}`);
        }
    }

    private async _checkout(ref: string): Promise<void> {
        try {
            await this._gitService.checkout(ref);
            vscode.window.showInformationMessage(`Checked out ${ref}`);
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to checkout: ${getErrorMessage(error as Error)}`);
        }
    }

    private async _cherryPick(hash: string): Promise<void> {
        try {
            await this._gitService.cherryPick(hash);
            vscode.window.showInformationMessage(`Cherry-picked ${shortHash(hash)}`);
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to cherry-pick: ${getErrorMessage(error as Error)}`);
        }
    }

    private async _revert(hash: string): Promise<void> {
        try {
            await this._gitService.revert(hash);
            vscode.window.showInformationMessage(`Reverted ${shortHash(hash)}`);
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to revert: ${getErrorMessage(error as Error)}`);
        }
    }

    private _getHtmlForWebview(): string {
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Git Log</title>
    <style>
        :root {
            --bg-color: var(--vscode-editor-background);
            --fg-color: var(--vscode-editor-foreground);
            --border-color: var(--vscode-panel-border);
            --header-bg: var(--vscode-sideBarSectionHeader-background);
            --hover-bg: var(--vscode-list-hoverBackground);
            --selected-bg: var(--vscode-list-activeSelectionBackground);
        }
        
        * { box-sizing: border-box; margin: 0; padding: 0; }
        
        body {
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            color: var(--fg-color);
            background: var(--bg-color);
            height: 100vh;
            display: flex;
            flex-direction: column;
        }
        
        .toolbar {
            display: flex;
            gap: 8px;
            padding: 8px;
            background: var(--header-bg);
            border-bottom: 1px solid var(--border-color);
            flex-wrap: wrap;
            align-items: center;
        }
        
        .toolbar input, .toolbar select {
            background: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            padding: 4px 8px;
            border-radius: 2px;
            font-size: 12px;
        }
        
        .toolbar input:focus, .toolbar select:focus {
            outline: 1px solid var(--vscode-focusBorder);
        }
        
        .toolbar button {
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            padding: 4px 12px;
            cursor: pointer;
            border-radius: 2px;
            font-size: 12px;
        }
        
        .toolbar button:hover {
            background: var(--vscode-button-hoverBackground);
        }
        
        .filter-group {
            display: flex;
            align-items: center;
            gap: 4px;
        }
        
        .filter-group label {
            font-size: 11px;
            opacity: 0.8;
        }
        
        .main-container {
            flex: 1;
            display: flex;
            overflow: hidden;
        }
        
        .log-panel {
            flex: 1;
            overflow: auto;
            min-width: 0;
        }
        
        .details-panel {
            width: 350px;
            border-left: 1px solid var(--border-color);
            display: flex;
            flex-direction: column;
            overflow: hidden;
        }
        
        .details-panel.hidden {
            display: none;
        }
        
        .details-header {
            padding: 12px;
            background: var(--header-bg);
            border-bottom: 1px solid var(--border-color);
        }
        
        .details-header h3 {
            font-size: 13px;
            font-weight: 500;
            margin-bottom: 8px;
        }
        
        .details-meta {
            font-size: 11px;
            opacity: 0.8;
        }
        
        .details-meta div {
            margin-bottom: 4px;
        }
        
        .details-message {
            padding: 12px;
            border-bottom: 1px solid var(--border-color);
            white-space: pre-wrap;
            font-size: 12px;
        }
        
        .details-files {
            flex: 1;
            overflow: auto;
        }
        
        .details-files-header {
            padding: 8px 12px;
            background: var(--header-bg);
            font-size: 11px;
            font-weight: 500;
            position: sticky;
            top: 0;
        }
        
        .file-item {
            display: flex;
            align-items: center;
            padding: 4px 12px;
            font-size: 12px;
            cursor: pointer;
            user-select: none;
        }
        
        .file-item:hover {
            background: var(--hover-bg);
        }
        
        .file-item.selected {
            background: var(--selected-bg);
        }
        
        .file-item-hint {
            font-size: 10px;
            opacity: 0.6;
            margin-left: auto;
            padding-left: 8px;
        }
        
        .file-status {
            width: 16px;
            height: 16px;
            margin-right: 8px;
            font-size: 10px;
            font-weight: bold;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 2px;
        }
        
        .file-status.A { background: #4CAF50; color: white; }
        .file-status.M { background: #2196F3; color: white; }
        .file-status.D { background: #f44336; color: white; }
        .file-status.R { background: #9C27B0; color: white; }
        
        .file-stats {
            margin-left: auto;
            font-size: 10px;
            opacity: 0.7;
        }
        
        .file-stats .additions { color: #4CAF50; }
        .file-stats .deletions { color: #f44336; }
        
        .log-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 12px;
        }
        
        .log-table th {
            position: sticky;
            top: 0;
            background: var(--header-bg);
            text-align: left;
            padding: 6px 8px;
            border-bottom: 1px solid var(--border-color);
            font-weight: 500;
            white-space: nowrap;
            z-index: 1;
        }
        
        .log-table td {
            padding: 4px 8px;
            border-bottom: 1px solid var(--border-color);
            white-space: nowrap;
        }
        
        .log-table tr:hover { background: var(--hover-bg); }
        .log-table tr.selected { background: var(--selected-bg); }
        .commit-row { cursor: pointer; }
        
        .graph-cell {
            width: 120px;
            min-width: 120px;
            padding: 0 !important;
            overflow: hidden;
        }
        
        .graph-canvas {
            display: block;
        }
        
        .hash {
            font-family: var(--vscode-editor-font-family);
            color: var(--vscode-textLink-foreground);
        }
        
        .message {
            max-width: 400px;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        
        .refs {
            display: inline-flex;
            gap: 4px;
            margin-left: 8px;
        }
        
        .ref-badge {
            padding: 1px 6px;
            border-radius: 10px;
            font-size: 10px;
            font-weight: 500;
        }
        
        .ref-badge.branch { background: #2196F3; color: white; }
        .ref-badge.remote { background: #9C27B0; color: white; }
        .ref-badge.tag { background: #FF9800; color: white; }
        .ref-badge.head { background: #4CAF50; color: white; }
        
        .author { color: var(--vscode-textPreformat-foreground); }
        .date { opacity: 0.7; }
        
        .context-menu {
            position: fixed;
            background: var(--vscode-menu-background);
            border: 1px solid var(--vscode-menu-border);
            border-radius: 4px;
            padding: 4px 0;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
            z-index: 1000;
            display: none;
        }
        
        .context-menu.visible { display: block; }
        
        .context-menu-item {
            padding: 6px 16px;
            cursor: pointer;
            font-size: 12px;
        }
        
        .context-menu-item:hover {
            background: var(--vscode-menu-selectionBackground);
            color: var(--vscode-menu-selectionForeground);
        }
        
        .context-menu-separator {
            height: 1px;
            background: var(--vscode-menu-separatorBackground);
            margin: 4px 0;
        }
        
        .empty-state {
            display: flex;
            align-items: center;
            justify-content: center;
            height: 200px;
            opacity: 0.5;
        }
        
        .placeholder-text {
            padding: 20px;
            text-align: center;
            opacity: 0.6;
            font-size: 12px;
        }
        
        .branch-dropdown {
            position: relative;
            display: inline-block;
        }
        
        .branch-dropdown-btn {
            background: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            padding: 4px 24px 4px 8px;
            border-radius: 2px;
            font-size: 12px;
            cursor: pointer;
            min-width: 150px;
            text-align: left;
            position: relative;
        }
        
        .branch-dropdown-btn::after {
            content: '▼';
            position: absolute;
            right: 8px;
            font-size: 8px;
        }
        
        .branch-dropdown-menu {
            position: absolute;
            top: 100%;
            left: 0;
            background: var(--vscode-menu-background);
            border: 1px solid var(--vscode-menu-border);
            border-radius: 4px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
            z-index: 100;
            min-width: 200px;
            max-height: 300px;
            overflow-y: auto;
            display: none;
        }
        
        .branch-dropdown-menu.open { display: block; }
        
        .branch-menu-section {
            padding: 4px 0;
            border-bottom: 1px solid var(--vscode-menu-separatorBackground);
        }
        
        .branch-menu-section:last-child { border-bottom: none; }
        
        .branch-menu-header {
            padding: 4px 12px;
            font-size: 10px;
            text-transform: uppercase;
            opacity: 0.6;
            font-weight: 600;
        }
        
        .branch-menu-item {
            display: flex;
            align-items: center;
            padding: 4px 12px;
            cursor: pointer;
            font-size: 12px;
            gap: 8px;
        }
        
        .branch-menu-item:hover {
            background: var(--vscode-menu-selectionBackground);
            color: var(--vscode-menu-selectionForeground);
        }
        
        .branch-menu-item.active {
            background: var(--vscode-list-activeSelectionBackground);
        }
        
        .branch-menu-item .star {
            cursor: pointer;
            opacity: 0.4;
        }
        
        .branch-menu-item .star.favorited {
            opacity: 1;
            color: #FFD700;
        }
        
        .branch-menu-item .star:hover { opacity: 1; }
        
        .repo-name {
            font-size: 11px;
            padding: 4px 12px;
            opacity: 0.7;
            display: flex;
            align-items: center;
            gap: 4px;
        }
        
        .repo-icon { font-size: 14px; }
    </style>
</head>
<body>
    <div class="toolbar">
        <div class="filter-group">
            <label>Branch:</label>
            <div class="branch-dropdown">
                <button class="branch-dropdown-btn" id="branchDropdownBtn" onclick="toggleBranchDropdown()">
                    All branches
                </button>
                <div class="branch-dropdown-menu" id="branchDropdownMenu">
                    <div class="branch-menu-section">
                        <div class="branch-menu-item" onclick="selectBranch('')">
                            <span>All branches</span>
                        </div>
                    </div>
                    <div class="branch-menu-section" id="favoritesSection" style="display: none;">
                        <div class="branch-menu-header">★ Favorites</div>
                        <div id="favoritesList"></div>
                    </div>
                    <div class="branch-menu-section">
                        <div class="branch-menu-header">Local</div>
                        <div id="localBranchesList"></div>
                    </div>
                    <div class="branch-menu-section">
                        <div class="branch-menu-header">Remote</div>
                        <div id="remoteBranchesList"></div>
                    </div>
                </div>
            </div>
        </div>
        
        <div class="filter-group">
            <label>Search:</label>
            <input type="text" id="searchFilter" placeholder="Text or hash" style="width: 120px;">
        </div>
        
        <div class="filter-group">
            <label>User:</label>
            <input type="text" id="authorFilter" placeholder="Author" style="width: 100px;">
        </div>
        
        <div class="filter-group">
            <label>Date:</label>
            <input type="date" id="sinceFilter" title="From">
            <span>-</span>
            <input type="date" id="untilFilter" title="To">
        </div>
        
        <button onclick="refresh()">↻ Refresh</button>
    </div>
    
    <div class="main-container">
        <div class="log-panel">
            <table class="log-table">
                <thead>
                    <tr>
                        <th class="graph-cell">Graph</th>
                        <th>Hash</th>
                        <th>Message</th>
                        <th>Author</th>
                        <th>Date</th>
                    </tr>
                </thead>
                <tbody id="logBody"></tbody>
            </table>
        </div>
        
        <div id="detailsPanel" class="details-panel hidden">
            <div class="details-header">
                <div class="repo-name" id="repoName"><span class="repo-icon">📁</span> <span id="repoNameText"></span></div>
                <h3 id="detailsTitle">Commit Details</h3>
                <div class="details-meta">
                    <div id="detailsAuthor"></div>
                    <div id="detailsDate"></div>
                    <div id="detailsHash"></div>
                </div>
            </div>
            <div id="detailsMessage" class="details-message"></div>
            <div class="details-files">
                <div class="details-files-header">Changed Files (<span id="filesCount">0</span>)</div>
                <div id="filesList"></div>
            </div>
        </div>
    </div>
    
    <div id="contextMenu" class="context-menu">
        <div class="context-menu-item" onclick="checkout()">Checkout Revision</div>
        <div class="context-menu-item" onclick="copyHash()">Copy Revision Number</div>
        <div class="context-menu-separator"></div>
        <div class="context-menu-item" onclick="cherryPick()">Cherry-Pick</div>
        <div class="context-menu-item" onclick="revert()">Revert Commit</div>
    </div>
    
    <script>
        const vscode = acquireVsCodeApi();
        let graphData = [];
        let selectedHash = null;
        let currentBranch = '';
        
        const COLORS = ['#4CAF50', '#2196F3', '#9C27B0', '#FF9800', '#E91E63', '#00BCD4', '#8BC34A', '#FF5722'];
        const LANE_WIDTH = 14;
        const ROW_HEIGHT = 22;
        const DOT_RADIUS = 4;
        
        function formatDate(dateStr) {
            const date = new Date(dateStr);
            const now = new Date();
            const diff = now - date;
            
            if (diff < 60000) return 'Just now';
            if (diff < 3600000) return Math.floor(diff / 60000) + ' min ago';
            if (diff < 86400000) return Math.floor(diff / 3600000) + ' hours ago';
            if (diff < 604800000) return Math.floor(diff / 86400000) + ' days ago';
            
            return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        }
        
        function renderRefs(refs) {
            if (!refs || refs.length === 0) return '';
            
            return refs.map(ref => {
                let className = 'branch';
                let displayName = ref;
                
                if (ref.startsWith('HEAD')) {
                    className = 'head';
                } else if (ref.startsWith('tag:')) {
                    className = 'tag';
                    displayName = ref.replace('tag: ', '');
                } else if (ref.includes('/')) {
                    className = 'remote';
                }
                
                return '<span class="ref-badge ' + className + '">' + displayName + '</span>';
            }).join('');
        }
        
        function drawGraph(canvas, data, maxLanes) {
            const ctx = canvas.getContext('2d');
            const width = (maxLanes + 1) * LANE_WIDTH;
            canvas.width = width;
            canvas.height = ROW_HEIGHT;
            
            ctx.clearRect(0, 0, width, ROW_HEIGHT);
            
            const midY = ROW_HEIGHT / 2;
            
            // Draw vertical lane lines
            data.lanes.forEach((color, lane) => {
                if (color !== null) {
                    ctx.strokeStyle = COLORS[color % COLORS.length];
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(lane * LANE_WIDTH + LANE_WIDTH / 2, 0);
                    ctx.lineTo(lane * LANE_WIDTH + LANE_WIDTH / 2, ROW_HEIGHT);
                    ctx.stroke();
                }
            });
            
            // Draw connections (merge/branch lines)
            data.connections.forEach(conn => {
                const fromX = conn.fromLane * LANE_WIDTH + LANE_WIDTH / 2;
                const toX = conn.toLane * LANE_WIDTH + LANE_WIDTH / 2;
                ctx.strokeStyle = COLORS[conn.color % COLORS.length];
                ctx.lineWidth = 2;
                
                if (conn.type !== 'straight' && fromX !== toX) {
                    ctx.beginPath();
                    ctx.moveTo(fromX, 0);
                    ctx.bezierCurveTo(fromX, midY, toX, midY, toX, midY);
                    ctx.stroke();
                }
            });
            
            // Draw commit dot
            const dotX = data.dot * LANE_WIDTH + LANE_WIDTH / 2;
            const dotColor = data.lanes[data.dot] !== null ? data.lanes[data.dot] : 0;
            
            ctx.fillStyle = COLORS[dotColor % COLORS.length];
            ctx.beginPath();
            ctx.arc(dotX, midY, DOT_RADIUS, 0, Math.PI * 2);
            ctx.fill();
            
            // White border for visibility
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        
        function renderLog(data) {
            graphData = data.graphData;
            currentBranch = data.currentBranch;
            
            const tbody = document.getElementById('logBody');
            tbody.innerHTML = '';
            
            if (graphData.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No commits found</td></tr>';
                return;
            }
            
            // Calculate max lanes for consistent width
            const maxLanes = Math.max(...graphData.map(d => d.lanes.length), 1);
            
            graphData.forEach((data) => {
                const commit = data.commit;
                const tr = document.createElement('tr');
                tr.className = 'commit-row';
                tr.dataset.hash = commit.hash;
                
                // Graph cell with canvas
                const graphTd = document.createElement('td');
                graphTd.className = 'graph-cell';
                const canvas = document.createElement('canvas');
                canvas.className = 'graph-canvas';
                graphTd.appendChild(canvas);
                drawGraph(canvas, data, maxLanes);
                tr.appendChild(graphTd);
                
                // Hash
                const hashTd = document.createElement('td');
                hashTd.innerHTML = '<span class="hash">' + commit.shortHash + '</span>';
                tr.appendChild(hashTd);
                
                // Message with refs
                const msgTd = document.createElement('td');
                msgTd.className = 'message';
                msgTd.innerHTML = commit.message + '<span class="refs">' + renderRefs(commit.refs) + '</span>';
                tr.appendChild(msgTd);
                
                // Author
                const authorTd = document.createElement('td');
                authorTd.className = 'author';
                authorTd.textContent = commit.author;
                tr.appendChild(authorTd);
                
                // Date
                const dateTd = document.createElement('td');
                dateTd.className = 'date';
                dateTd.textContent = formatDate(commit.date);
                tr.appendChild(dateTd);
                
                tr.onclick = () => selectCommit(commit.hash);
                tr.oncontextmenu = (e) => showContextMenu(e, commit.hash);
                
                tbody.appendChild(tr);
            });
        }
        
        function selectCommit(hash) {
            selectedHash = hash;
            
            document.querySelectorAll('.commit-row').forEach(row => {
                row.classList.toggle('selected', row.dataset.hash === hash);
            });
            
            vscode.postMessage({ command: 'selectCommit', hash });
        }
        
        let currentCommitDetails = null;
        let branchData = { local: [], remote: [], favorites: [], current: '' };
        let selectedBranch = '';
        
        function showDetails(details) {
            currentCommitDetails = details;
            const panel = document.getElementById('detailsPanel');
            panel.classList.remove('hidden');
            
            // Show repo name if available
            if (details.repoName) {
                document.getElementById('repoNameText').textContent = details.repoName;
            }
            
            document.getElementById('detailsTitle').textContent = details.shortHash;
            document.getElementById('detailsAuthor').textContent = '👤 ' + details.author + ' <' + details.authorEmail + '>';
            document.getElementById('detailsDate').textContent = '📅 ' + formatDate(details.date);
            document.getElementById('detailsHash').textContent = '🔗 ' + details.hash;
            document.getElementById('detailsMessage').textContent = details.message;
            
            const filesList = document.getElementById('filesList');
            const files = details.files || [];
            document.getElementById('filesCount').textContent = files.length;
            
            // Get parent hash for diff comparison
            const parentHash = details.parents && details.parents.length > 0 ? details.parents[0] : '';
            
            filesList.innerHTML = files.map(file => {
                const stats = file.additions || file.deletions 
                    ? '<span class="file-stats"><span class="additions">+' + (file.additions || 0) + '</span> <span class="deletions">-' + (file.deletions || 0) + '</span></span>'
                    : '';
                
                const escapedPath = file.path.replace(/'/g, "\\\\'").replace(/\\\\/g, '/');
                
                return '<div class="file-item" data-path="' + file.path + '" data-hash="' + details.hash + '" data-parent="' + parentHash + '">' +
                    '<span class="file-status ' + file.status + '">' + file.status + '</span>' +
                    '<span class="file-path">' + file.path + '</span>' +
                    stats +
                    '</div>';
            }).join('');
            
            // Add double-click handlers to file items
            document.querySelectorAll('.file-item').forEach(item => {
                item.ondblclick = function() {
                    const path = this.dataset.path;
                    const hash = this.dataset.hash;
                    const parentHash = this.dataset.parent;
                    openDiff(hash, parentHash, path);
                };
                item.onclick = function() {
                    // Single click just highlights
                    document.querySelectorAll('.file-item').forEach(f => f.classList.remove('selected'));
                    this.classList.add('selected');
                };
            });
        }
        
        function openDiff(hash, parentHash, path) {
            vscode.postMessage({ 
                command: 'diffFile', 
                hash: hash, 
                parentHash: parentHash,
                ref: path 
            });
        }
        
        function viewFile(hash, path) {
            vscode.postMessage({ command: 'viewFile', hash, ref: path });
        }
        
        function showContextMenu(e, hash) {
            e.preventDefault();
            selectedHash = hash;
            
            const menu = document.getElementById('contextMenu');
            menu.style.left = e.pageX + 'px';
            menu.style.top = e.pageY + 'px';
            menu.classList.add('visible');
            
            document.querySelectorAll('.commit-row').forEach(row => {
                row.classList.toggle('selected', row.dataset.hash === hash);
            });
        }
        
        function hideContextMenu() {
            document.getElementById('contextMenu').classList.remove('visible');
        }
        
        document.addEventListener('click', hideContextMenu);
        
        function refresh() {
            vscode.postMessage({ command: 'refresh' });
        }
        
        function checkout() {
            if (selectedHash) {
                vscode.postMessage({ command: 'checkout', ref: selectedHash });
            }
            hideContextMenu();
        }
        
        function copyHash() {
            if (selectedHash) {
                vscode.postMessage({ command: 'copyHash', hash: selectedHash });
            }
            hideContextMenu();
        }
        
        function cherryPick() {
            if (selectedHash) {
                vscode.postMessage({ command: 'cherryPick', hash: selectedHash });
            }
            hideContextMenu();
        }
        
        function revert() {
            if (selectedHash) {
                vscode.postMessage({ command: 'revert', hash: selectedHash });
            }
            hideContextMenu();
        }
        
        // Branch dropdown functions
        function toggleBranchDropdown() {
            const menu = document.getElementById('branchDropdownMenu');
            menu.classList.toggle('open');
        }
        
        function selectBranch(branchName) {
            selectedBranch = branchName;
            document.getElementById('branchDropdownBtn').textContent = branchName || 'All branches';
            document.getElementById('branchDropdownMenu').classList.remove('open');
            applyFilters();
        }
        
        function toggleFavorite(branchName, event) {
            event.stopPropagation();
            vscode.postMessage({ command: 'toggleFavorite', branchName });
        }
        
        function updateBranchDropdown(data) {
            branchData = data;
            
            // Update favorites section
            const favSection = document.getElementById('favoritesSection');
            const favList = document.getElementById('favoritesList');
            if (data.favorites && data.favorites.length > 0) {
                favSection.style.display = 'block';
                favList.innerHTML = data.favorites.map(branch => 
                    '<div class="branch-menu-item" onclick="selectBranch(\\'' + branch + '\\')">' +
                    '<span class="star favorited" onclick="toggleFavorite(\\'' + branch + '\\', event)">★</span>' +
                    '<span>' + branch + '</span>' +
                    (branch === data.current ? ' (current)' : '') +
                    '</div>'
                ).join('');
            } else {
                favSection.style.display = 'none';
            }
            
            // Update local branches
            const localList = document.getElementById('localBranchesList');
            localList.innerHTML = data.local.map(branch => {
                const isFav = data.favorites && data.favorites.includes(branch);
                return '<div class="branch-menu-item' + (branch === data.current ? ' active' : '') + '" onclick="selectBranch(\\'' + branch + '\\')">' +
                    '<span class="star' + (isFav ? ' favorited' : '') + '" onclick="toggleFavorite(\\'' + branch + '\\', event)">' + (isFav ? '★' : '☆') + '</span>' +
                    '<span>' + branch + '</span>' +
                    (branch === data.current ? ' (current)' : '') +
                    '</div>';
            }).join('');
            
            // Update remote branches
            const remoteList = document.getElementById('remoteBranchesList');
            remoteList.innerHTML = data.remote.map(branch => {
                const isFav = data.favorites && data.favorites.includes(branch);
                return '<div class="branch-menu-item" onclick="selectBranch(\\'' + branch + '\\')">' +
                    '<span class="star' + (isFav ? ' favorited' : '') + '" onclick="toggleFavorite(\\'' + branch + '\\', event)">' + (isFav ? '★' : '☆') + '</span>' +
                    '<span>' + branch + '</span>' +
                    '</div>';
            }).join('');
        }
        
        // Close dropdown when clicking outside
        document.addEventListener('click', function(e) {
            if (!e.target.closest('.branch-dropdown')) {
                document.getElementById('branchDropdownMenu').classList.remove('open');
            }
        });
        
        // Filter handlers
        let filterTimeout;
        function applyFilters() {
            clearTimeout(filterTimeout);
            filterTimeout = setTimeout(() => {
                vscode.postMessage({
                    command: 'filter',
                    filters: {
                        branch: selectedBranch,
                        author: document.getElementById('authorFilter').value,
                        search: document.getElementById('searchFilter').value,
                        since: document.getElementById('sinceFilter').value,
                        until: document.getElementById('untilFilter').value
                    }
                });
            }, 300);
        }
        
        document.getElementById('authorFilter').oninput = applyFilters;
        document.getElementById('searchFilter').oninput = applyFilters;
        document.getElementById('sinceFilter').onchange = applyFilters;
        document.getElementById('untilFilter').onchange = applyFilters;
        
        window.addEventListener('message', event => {
            const message = event.data;
            switch (message.command) {
                case 'updateLog':
                    renderLog(message);
                    break;
                case 'showDetails':
                    showDetails(message.details);
                    break;
                case 'updateBranches':
                    updateBranchDropdown(message.branches);
                    break;
            }
        });
    </script>
</body>
</html>`;
    }
}


