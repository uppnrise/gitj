import * as vscode from 'vscode';
import { spawn } from 'child_process';
import * as path from 'path';
import { GIT_CONSTANTS, isGitExecError, getErrorMessage } from '../constants';
import { parseTrackingInfo } from '../utils/formatters';

export interface GitCommit {
    hash: string;
    shortHash: string;
    author: string;
    authorEmail: string;
    date: Date;
    message: string;
    parents: string[];
    refs: string[];
}

export interface GitBranch {
    name: string;
    isRemote: boolean;
    isCurrent: boolean;
    upstream?: string;
    ahead?: number;
    behind?: number;
    lastCommit?: string;
}

export interface GitBlameInfo {
    hash: string;
    author: string;
    authorEmail: string;
    date: Date;
    lineNumber: number;
    content: string;
    summary: string;
}

export interface GitFileChange {
    path: string;
    status: 'A' | 'M' | 'D' | 'R' | 'C';
    additions: number;
    deletions: number;
}

export interface LogOptions {
    maxCount?: number;
    branch?: string;
    author?: string;
    since?: string;
    until?: string;
    path?: string;
    search?: string;
}

export class GitService {
    private workspaceRoot: string | undefined;
    private _onDidChangeRepository = new vscode.EventEmitter<void>();
    readonly onDidChangeRepository = this._onDidChangeRepository.event;

    async initialize(): Promise<void> {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (workspaceFolders && workspaceFolders.length > 0) {
            this.workspaceRoot = workspaceFolders[0].uri.fsPath;
        }
    }

    private async execGit(command: string, cwd?: string): Promise<string> {
        const workDir = cwd || this.workspaceRoot;
        if (!workDir) {
            throw new Error('No workspace folder open');
        }

        try {
            // Use spawn with shell: false to avoid Windows CMD % interpretation issues
            const args = this.parseGitCommand(command);
            const result = await this.spawnGit(args, workDir);
            return result.trim();
        } catch (error) {
            if (isGitExecError(error as object)) {
                throw new Error(getErrorMessage(error as object));
            }
            throw error;
        }
    }

    private parseGitCommand(command: string): string[] {
        // Parse command string into arguments, respecting quotes
        const args: string[] = [];
        let current = '';
        let inQuotes = false;
        let quoteChar = '';

        for (let i = 0; i < command.length; i++) {
            const char = command[i];

            if ((char === '"' || char === "'") && !inQuotes) {
                inQuotes = true;
                quoteChar = char;
            } else if (char === quoteChar && inQuotes) {
                inQuotes = false;
                quoteChar = '';
            } else if (char === ' ' && !inQuotes) {
                if (current) {
                    args.push(current);
                    current = '';
                }
            } else {
                current += char;
            }
        }

        if (current) {
            args.push(current);
        }

        return args;
    }

    private spawnGit(args: string[], cwd: string): Promise<string> {
        return new Promise((resolve, reject) => {
            const process = spawn('git', args, {
                cwd,
                shell: false,
                windowsHide: true
            });

            let stdout = '';
            let stderr = '';

            process.stdout.on('data', (data: Buffer) => {
                stdout += data.toString();
            });

            process.stderr.on('data', (data: Buffer) => {
                stderr += data.toString();
            });

            process.on('close', (code: number | null) => {
                if (code === 0) {
                    resolve(stdout);
                } else {
                    reject({ stderr, stdout, code: code || 1 });
                }
            });

            process.on('error', (err: Error) => {
                reject(err);
            });
        });
    }

    private notifyRepositoryChange(): void {
        this._onDidChangeRepository.fire();
    }

    async isGitRepository(): Promise<boolean> {
        try {
            await this.execGit('rev-parse --is-inside-work-tree');
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Gets the repository name from the workspace folder
     */
    getRepositoryName(): string {
        if (!this.workspaceRoot) {
            return 'Unknown';
        }
        return this.workspaceRoot.split(/[\\/]/).pop() || 'Unknown';
    }

    async getCurrentBranch(): Promise<string> {
        return this.execGit('rev-parse --abbrev-ref HEAD');
    }

    async getBranches(): Promise<GitBranch[]> {
        const branches: GitBranch[] = [];
        const localBranches = await this.getLocalBranches();
        branches.push(...localBranches);
        const remoteBranches = await this.getRemoteBranches();
        branches.push(...remoteBranches);
        return branches;
    }

    private async getLocalBranches(): Promise<GitBranch[]> {
        const output = await this.execGit(
            'branch -vv --format="%(refname:short)|%(upstream:short)|%(upstream:track)|%(objectname:short)|%(HEAD)"'
        );
        const lines = output.split('\n').filter(l => l.trim());

        return lines.map(line => {
            const [name, upstream, track, commit, head] = line.split('|');
            const { ahead, behind } = parseTrackingInfo(track);

            return {
                name,
                isRemote: false,
                isCurrent: head === '*',
                upstream: upstream || undefined,
                ahead,
                behind,
                lastCommit: commit
            };
        });
    }

    private async getRemoteBranches(): Promise<GitBranch[]> {
        try {
            const output = await this.execGit('branch -r --format="%(refname:short)|%(objectname:short)"');
            const lines = output.split('\n').filter(l => l.trim() && !l.includes('HEAD'));

            return lines.map(line => {
                const [name, commit] = line.split('|');
                return {
                    name,
                    isRemote: true,
                    isCurrent: false,
                    lastCommit: commit
                };
            });
        } catch {
            return [];
        }
    }

    async getLog(options: LogOptions = {}): Promise<GitCommit[]> {
        const args = this.buildLogArgs(options);
        const output = await this.execGit(args.join(' '));
        return this.parseLogOutput(output);
    }

    private buildLogArgs(options: LogOptions): string[] {
        const args = ['log'];
        const maxCount = options.maxCount || GIT_CONSTANTS.DEFAULT_MAX_COMMITS;

        args.push(`--max-count=${maxCount}`);
        args.push('--format=%H|%h|%an|%ae|%aI|%s|%P|%D');

        if (options.branch) {
            args.push(options.branch);
        }
        if (options.author) {
            args.push(`--author=${options.author}`);
        }
        if (options.since) {
            args.push(`--since=${options.since}`);
        }
        if (options.until) {
            args.push(`--until=${options.until}`);
        }
        if (options.search) {
            args.push(`--grep=${options.search}`);
        }
        if (options.path) {
            args.push('--', options.path);
        }

        return args;
    }

    private parseLogOutput(output: string): GitCommit[] {
        const lines = output.split('\n').filter(l => l.trim());

        return lines.map(line => {
            const [hash, shortHash, author, authorEmail, date, message, parents, refs] = line.split('|');
            return {
                hash,
                shortHash,
                author,
                authorEmail,
                date: new Date(date),
                message,
                parents: parents ? parents.split(' ') : [],
                refs: refs ? refs.split(', ').filter(r => r.trim()) : []
            };
        });
    }

    async getBlame(filePath: string): Promise<GitBlameInfo[]> {
        const relativePath = path.relative(this.workspaceRoot || '', filePath);
        const output = await this.execGit(`blame -l --line-porcelain "${relativePath}"`);
        return this.parseBlameOutput(output);
    }

    private parseBlameOutput(output: string): GitBlameInfo[] {
        const blameInfo: GitBlameInfo[] = [];
        const lines = output.split('\n');
        let currentInfo: Partial<GitBlameInfo> = {};

        for (const line of lines) {
            if (line.match(/^[a-f0-9]{40}/)) {
                const parts = line.split(' ');
                currentInfo.hash = parts[0];
                currentInfo.lineNumber = parseInt(parts[2], 10);
            } else if (line.startsWith('author ')) {
                currentInfo.author = line.substring(7);
            } else if (line.startsWith('author-mail ')) {
                currentInfo.authorEmail = line.substring(12).replace(/[<>]/g, '');
            } else if (line.startsWith('author-time ')) {
                currentInfo.date = new Date(parseInt(line.substring(12), 10) * 1000);
            } else if (line.startsWith('summary ')) {
                currentInfo.summary = line.substring(8);
            } else if (line.startsWith('\t')) {
                currentInfo.content = line.substring(1);
                if (this.isCompleteBlameInfo(currentInfo)) {
                    blameInfo.push(currentInfo as GitBlameInfo);
                }
                currentInfo = {};
            }
        }

        return blameInfo;
    }

    private isCompleteBlameInfo(info: Partial<GitBlameInfo>): boolean {
        return !!(info.hash && info.author && info.date && info.lineNumber);
    }

    async getCommitDetails(hash: string): Promise<{
        commit: GitCommit;
        files: GitFileChange[];
        diff: string;
    }> {
        const commit = await this.getCommitInfo(hash);
        const files = await this.getCommitFiles(hash);
        const diff = await this.getCommitDiff(hash);
        return { commit, files, diff };
    }

    private async getCommitInfo(hash: string): Promise<GitCommit> {
        const output = await this.execGit(`show ${hash} --format="%H|%h|%an|%ae|%aI|%s|%P|%D" --no-patch`);
        const [hashFull, shortHash, author, authorEmail, date, message, parents, refs] = output.split('|');

        return {
            hash: hashFull,
            shortHash,
            author,
            authorEmail,
            date: new Date(date),
            message,
            parents: parents ? parents.split(' ') : [],
            refs: refs ? refs.split(', ').filter(r => r.trim()) : []
        };
    }

    async getCommitFiles(hash: string): Promise<GitFileChange[]> {
        const output = await this.execGit(`diff-tree --no-commit-id --name-status -r ${hash}`);
        return output.split('\n')
            .filter(l => l.trim())
            .map(line => {
                const parts = line.split('\t');
                const status = parts[0] as 'A' | 'M' | 'D' | 'R' | 'C';
                const filePath = parts[1];
                return {
                    path: filePath,
                    status: status.charAt(0) as 'A' | 'M' | 'D' | 'R' | 'C',
                    additions: 0,
                    deletions: 0
                };
            });
    }

    async getFileAtCommit(hash: string, filePath: string): Promise<string> {
        return this.execGit(`show ${hash}:"${filePath}"`);
    }

    private async getCommitDiff(hash: string): Promise<string> {
        return this.execGit(`show ${hash} --format=""`);
    }

    async getFileHistory(filePath: string, maxCount = 100): Promise<GitCommit[]> {
        const relativePath = path.relative(this.workspaceRoot || '', filePath);
        return this.getLog({ maxCount, path: relativePath });
    }

    async checkout(branch: string): Promise<void> {
        await this.execGit(`checkout "${branch}"`);
        this.notifyRepositoryChange();
    }

    async createBranch(name: string, startPoint?: string): Promise<void> {
        const cmd = startPoint
            ? `checkout -b "${name}" "${startPoint}"`
            : `checkout -b "${name}"`;
        await this.execGit(cmd);
        this.notifyRepositoryChange();
    }

    async deleteBranch(name: string, force = false): Promise<void> {
        const flag = force ? '-D' : '-d';
        await this.execGit(`branch ${flag} "${name}"`);
        this.notifyRepositoryChange();
    }

    async merge(branch: string): Promise<void> {
        await this.execGit(`merge "${branch}"`);
        this.notifyRepositoryChange();
    }

    async rebase(branch: string): Promise<void> {
        await this.execGit(`rebase "${branch}"`);
        this.notifyRepositoryChange();
    }

    async cherryPick(hash: string): Promise<void> {
        await this.execGit(`cherry-pick ${hash}`);
        this.notifyRepositoryChange();
    }

    async revert(hash: string): Promise<void> {
        await this.execGit(`revert ${hash} --no-edit`);
        this.notifyRepositoryChange();
    }

    async fetch(): Promise<void> {
        await this.execGit('fetch --all --prune');
        this.notifyRepositoryChange();
    }

    async pull(): Promise<void> {
        await this.execGit('pull');
        this.notifyRepositoryChange();
    }

    async push(): Promise<void> {
        await this.execGit('push');
    }

    async getRemotes(): Promise<string[]> {
        const output = await this.execGit('remote');
        return output.split('\n').filter(r => r.trim());
    }

    async getTags(): Promise<string[]> {
        const output = await this.execGit('tag');
        return output.split('\n').filter(t => t.trim());
    }

    async getGraphData(): Promise<string> {
        return this.execGit('log --graph --oneline --all --decorate -100');
    }
}
