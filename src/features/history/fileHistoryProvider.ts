import * as vscode from 'vscode';
import * as path from 'path';
import { GitService, GitCommit } from '../../services/gitService';
import { shortHash, formatDate } from '../../utils/formatters';
import { UI_CONSTANTS } from '../../constants';

export class FileHistoryItem extends vscode.TreeItem {
    constructor(
        public readonly commit: GitCommit
    ) {
        super(commit.message, vscode.TreeItemCollapsibleState.None);
        
        this.contextValue = 'fileHistoryCommit';
        this.iconPath = new vscode.ThemeIcon('git-commit');
        
        // Description shows author and date
        const formattedDate = formatDate(commit.date, UI_CONSTANTS.DEFAULT_DATE_FORMAT);
        this.description = `${commit.author} • ${formattedDate}`;
        
        // Tooltip with full details
        this.tooltip = this.createTooltip();
        
        // Command to show diff
        this.command = {
            command: 'gitj.showCommitDetails',
            title: 'Show Commit',
            arguments: [commit.hash]
        };
    }

    private createTooltip(): vscode.MarkdownString {
        const md = new vscode.MarkdownString();
        md.appendMarkdown(`**${this.commit.message}**\n\n`);
        md.appendMarkdown(`👤 ${this.commit.author} <${this.commit.authorEmail}>\n\n`);
        md.appendMarkdown(`📅 ${this.commit.date.toLocaleString()}\n\n`);
        md.appendMarkdown(`🔗 \`${shortHash(this.commit.hash)}\`\n\n`);
        
        if (this.commit.refs.length > 0) {
            md.appendMarkdown(`🏷️ ${this.commit.refs.join(', ')}`);
        }
        
        return md;
    }
}

export class FileHistoryProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
    private _onDidChangeTreeData = new vscode.EventEmitter<vscode.TreeItem | undefined>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

    private currentFile?: vscode.Uri;
    private commits: GitCommit[] = [];

    constructor(private gitService: GitService) {}

    setFile(uri: vscode.Uri): void {
        this.currentFile = uri;
        this.refresh();
    }

    async refresh(): Promise<void> {
        if (!this.currentFile || this.currentFile.scheme !== 'file') {
            this.commits = [];
        } else {
            try {
                this.commits = await this.gitService.getFileHistory(this.currentFile.fsPath);
            } catch {
                // Silently handle errors - empty state is shown to user
                this.commits = [];
            }
        }
        this._onDidChangeTreeData.fire(undefined);
    }

    getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: vscode.TreeItem): Promise<vscode.TreeItem[]> {
        if (element) {
            return [];
        }

        if (!this.currentFile) {
            const item = new vscode.TreeItem('No file selected');
            item.iconPath = new vscode.ThemeIcon('info');
            return [item];
        }

        if (this.commits.length === 0) {
            const item = new vscode.TreeItem('No history available');
            item.iconPath = new vscode.ThemeIcon('info');
            return [item];
        }

        // Add header showing current file
        const items: vscode.TreeItem[] = [];
        
        const headerItem = new vscode.TreeItem(
            path.basename(this.currentFile.fsPath),
            vscode.TreeItemCollapsibleState.None
        );
        headerItem.iconPath = new vscode.ThemeIcon('file');
        headerItem.description = `${this.commits.length} commits`;
        headerItem.contextValue = 'fileHistoryHeader';
        items.push(headerItem);

        // Add commits
        items.push(...this.commits.map(commit => new FileHistoryItem(commit)));

        return items;
    }

    getParent(element: vscode.TreeItem): vscode.ProviderResult<vscode.TreeItem> {
        return undefined;
    }
}


