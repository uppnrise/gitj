import * as vscode from 'vscode';
import { GitService, GitBranch } from '../../services/gitService';
import { getErrorMessage } from '../../constants';

/**
 * Represents a folder in the branch hierarchy (e.g., "feature/", "bug/")
 */
export class BranchFolderItem extends vscode.TreeItem {
    public readonly children: (BranchFolderItem | BranchItem)[] = [];

    constructor(
        public readonly folderName: string,
        public readonly fullPath: string,
        public readonly isRemote: boolean
    ) {
        super(folderName, vscode.TreeItemCollapsibleState.Collapsed);
        this.contextValue = 'branchFolder';
        this.iconPath = new vscode.ThemeIcon('folder');
    }

    addChild(child: BranchFolderItem | BranchItem): void {
        this.children.push(child);
    }

    updateDescription(): void {
        const count = this.countBranches();
        this.description = `${count}`;
    }

    private countBranches(): number {
        let count = 0;
        for (const child of this.children) {
            if (child instanceof BranchFolderItem) {
                count += child.countBranches();
            } else {
                count += 1;
            }
        }
        return count;
    }
}

/**
 * Represents a single branch in the tree
 */
export class BranchItem extends vscode.TreeItem {
    constructor(
        public readonly branch: GitBranch,
        public readonly displayName: string
    ) {
        super(displayName, vscode.TreeItemCollapsibleState.None);
        
        this.contextValue = branch.isRemote ? 'remoteBranch' : 'localBranch';
        
        // Set icon based on branch type
        if (branch.isCurrent) {
            this.iconPath = new vscode.ThemeIcon('star-full', new vscode.ThemeColor('charts.yellow'));
            this.description = '(current)';
        } else if (branch.isRemote) {
            this.iconPath = new vscode.ThemeIcon('cloud');
        } else {
            this.iconPath = new vscode.ThemeIcon('git-branch');
        }

        // Add tracking info
        if (branch.ahead || branch.behind) {
            const parts: string[] = [];
            if (branch.ahead) {
                parts.push(`↑${branch.ahead}`);
            }
            if (branch.behind) {
                parts.push(`↓${branch.behind}`);
            }
            this.description = this.description 
                ? `${this.description} ${parts.join(' ')}` 
                : parts.join(' ');
        }

        // Tooltip with full info
        this.tooltip = this.createTooltip();

        // Command to show branch log
        this.command = {
            command: 'gitj.showBranchLog',
            title: 'Show Branch Log',
            arguments: [this]
        };
    }

    private createTooltip(): vscode.MarkdownString {
        const md = new vscode.MarkdownString();
        md.appendMarkdown(`**${this.branch.name}**\n\n`);
        
        if (this.branch.isCurrent) {
            md.appendMarkdown(`✅ Current branch\n\n`);
        }
        
        if (this.branch.upstream) {
            md.appendMarkdown(`📡 Tracks: ${this.branch.upstream}\n\n`);
        }
        
        if (this.branch.ahead || this.branch.behind) {
            if (this.branch.ahead) {
                md.appendMarkdown(`↑ ${this.branch.ahead} commit(s) ahead\n\n`);
            }
            if (this.branch.behind) {
                md.appendMarkdown(`↓ ${this.branch.behind} commit(s) behind\n\n`);
            }
        }
        
        if (this.branch.lastCommit) {
            md.appendMarkdown(`🔗 Last commit: \`${this.branch.lastCommit}\``);
        }

        return md;
    }
}

/**
 * Represents a category (Local, Remote, Tags)
 */
export class BranchCategoryItem extends vscode.TreeItem {
    public readonly children: (BranchFolderItem | BranchItem)[] = [];

    constructor(
        public readonly categoryLabel: string,
        public readonly category: 'local' | 'remote' | 'tags'
    ) {
        super(categoryLabel, vscode.TreeItemCollapsibleState.Expanded);
        
        this.contextValue = 'branchCategory';
        
        switch (category) {
            case 'local':
                this.iconPath = new vscode.ThemeIcon('git-branch');
                break;
            case 'remote':
                this.iconPath = new vscode.ThemeIcon('cloud');
                break;
            case 'tags':
                this.iconPath = new vscode.ThemeIcon('tag');
                break;
        }
    }

    setChildren(children: (BranchFolderItem | BranchItem)[]): void {
        this.children.length = 0;
        this.children.push(...children);
        this.updateDescription();
    }

    private updateDescription(): void {
        const count = this.countBranches();
        this.description = `${count}`;
    }

    private countBranches(): number {
        let count = 0;
        for (const child of this.children) {
            if (child instanceof BranchFolderItem) {
                count += this.countInFolder(child);
            } else {
                count += 1;
            }
        }
        return count;
    }

    private countInFolder(folder: BranchFolderItem): number {
        let count = 0;
        for (const child of folder.children) {
            if (child instanceof BranchFolderItem) {
                count += this.countInFolder(child);
            } else {
                count += 1;
            }
        }
        return count;
    }
}

/**
 * Utility to build hierarchical branch structure from flat branch list
 */
export function buildBranchHierarchy(
    branches: GitBranch[],
    isRemote: boolean
): (BranchFolderItem | BranchItem)[] {
    const root: Map<string, BranchFolderItem | BranchItem> = new Map();
    const folders: Map<string, BranchFolderItem> = new Map();

    // Sort branches for consistent ordering
    const sortedBranches = [...branches].sort((a, b) => a.name.localeCompare(b.name));

    for (const branch of sortedBranches) {
        // For remote branches, strip the remote prefix (e.g., "origin/")
        let branchPath = branch.name;
        if (isRemote && branchPath.includes('/')) {
            const firstSlash = branchPath.indexOf('/');
            branchPath = branchPath.substring(firstSlash + 1);
        }

        const parts = branchPath.split('/');
        
        if (parts.length === 1) {
            // No folder, add directly to root
            root.set(branch.name, new BranchItem(branch, parts[0]));
        } else {
            // Has folder structure
            let currentPath = '';
            let parentFolder: BranchFolderItem | null = null;

            for (let i = 0; i < parts.length - 1; i++) {
                const folderName = parts[i];
                currentPath = currentPath ? `${currentPath}/${folderName}` : folderName;

                let folder = folders.get(currentPath);
                if (!folder) {
                    folder = new BranchFolderItem(folderName, currentPath, isRemote);
                    folders.set(currentPath, folder);

                    if (parentFolder) {
                        parentFolder.addChild(folder);
                    } else {
                        root.set(currentPath, folder);
                    }
                }

                parentFolder = folder;
            }

            // Add the branch to the deepest folder
            if (parentFolder) {
                const displayName = parts[parts.length - 1];
                parentFolder.addChild(new BranchItem(branch, displayName));
            }
        }
    }

    // Update folder descriptions with counts
    for (const folder of folders.values()) {
        folder.updateDescription();
    }

    return Array.from(root.values());
}

/**
 * Tree data provider for Git branches with folder grouping
 */
export class BranchTreeProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
    private _onDidChangeTreeData = new vscode.EventEmitter<vscode.TreeItem | undefined>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

    private branches: GitBranch[] = [];
    private tags: string[] = [];
    private isInitialized = false;
    private localCategory: BranchCategoryItem | null = null;
    private remoteCategory: BranchCategoryItem | null = null;

    constructor(private gitService: GitService) {
        // Listen for repository changes
        gitService.onDidChangeRepository(() => this.refresh());
        // Initial load
        this.loadData();
    }

    private async loadData(): Promise<void> {
        try {
            this.branches = await this.gitService.getBranches();
            this.tags = await this.gitService.getTags();
            this.isInitialized = true;
            this.buildCategories();
        } catch (error) {
            // Silently handle errors - empty state is shown to user
            this.branches = [];
            this.tags = [];
        }
    }

    private buildCategories(): void {
        const localBranches = this.branches.filter(b => !b.isRemote);
        const remoteBranches = this.branches.filter(b => b.isRemote);

        // Build local category with hierarchy
        this.localCategory = new BranchCategoryItem('Local', 'local');
        const localHierarchy = buildBranchHierarchy(localBranches, false);
        this.localCategory.setChildren(localHierarchy);

        // Build remote category with hierarchy
        if (remoteBranches.length > 0) {
            this.remoteCategory = new BranchCategoryItem('Remote', 'remote');
            const remoteHierarchy = buildBranchHierarchy(remoteBranches, true);
            this.remoteCategory.setChildren(remoteHierarchy);
        } else {
            this.remoteCategory = null;
        }
    }

    async refresh(): Promise<void> {
        await this.loadData();
        this._onDidChangeTreeData.fire(undefined);
    }

    getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
        return element;
    }

    async getChildren(element?: vscode.TreeItem): Promise<vscode.TreeItem[]> {
        // Load data on first access if not yet initialized
        if (!this.isInitialized) {
            await this.loadData();
        }

        if (!element) {
            return this.getRootChildren();
        }

        if (element instanceof BranchCategoryItem) {
            return element.children;
        }

        if (element instanceof BranchFolderItem) {
            return element.children;
        }

        if (element.contextValue === 'tagsCategory') {
            return this.getTagItems();
        }

        return [];
    }

    private getRootChildren(): vscode.TreeItem[] {
        const items: vscode.TreeItem[] = [];
        const localBranches = this.branches.filter(b => !b.isRemote);

        // HEAD (current branch)
        const currentBranch = localBranches.find(b => b.isCurrent);
        if (currentBranch) {
            const headItem = new vscode.TreeItem('HEAD', vscode.TreeItemCollapsibleState.None);
            headItem.iconPath = new vscode.ThemeIcon('star-full', new vscode.ThemeColor('charts.yellow'));
            headItem.description = currentBranch.name;
            headItem.contextValue = 'head';
            headItem.command = {
                command: 'gitj.showBranchLog',
                title: 'Show Branch Log',
                arguments: [new BranchItem(currentBranch, currentBranch.name)]
            };
            items.push(headItem);
        }

        // Local branches category
        if (this.localCategory) {
            items.push(this.localCategory);
        }

        // Remote branches category
        if (this.remoteCategory) {
            items.push(this.remoteCategory);
        }

        // Tags category
        if (this.tags.length > 0) {
            const tagsCategory = new vscode.TreeItem('Tags', vscode.TreeItemCollapsibleState.Collapsed);
            tagsCategory.iconPath = new vscode.ThemeIcon('tag');
            tagsCategory.description = `${this.tags.length}`;
            tagsCategory.contextValue = 'tagsCategory';
            items.push(tagsCategory);
        }

        return items;
    }

    private getTagItems(): vscode.TreeItem[] {
        return this.tags.map(tag => {
            const item = new vscode.TreeItem(tag, vscode.TreeItemCollapsibleState.None);
            item.iconPath = new vscode.ThemeIcon('tag');
            item.contextValue = 'tag';
            item.command = {
                command: 'gitj.checkout',
                title: 'Checkout Tag',
                arguments: [tag]
            };
            return item;
        });
    }

    getParent(element: vscode.TreeItem): vscode.ProviderResult<vscode.TreeItem> {
        return undefined;
    }
}


