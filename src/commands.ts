import * as vscode from 'vscode';
import { GitService } from './services/gitService';
import { BlameController } from './features/blame/blameController';
import { BranchTreeProvider, BranchItem } from './features/branches/branchTreeProvider';
import { LogViewProvider } from './features/log/logViewProvider';
import { FileHistoryProvider } from './features/history/fileHistoryProvider';
import { formatCommitDetails, shortHash } from './utils/formatters';
import { getErrorMessage } from './constants';
import {
    resolveBranchName,
    executeGitOperation,
    executeWithProgress,
    confirmAction
} from './utils/commandHelpers';

export function registerCommands(
    context: vscode.ExtensionContext,
    gitService: GitService,
    blameController: BlameController,
    branchTreeProvider: BranchTreeProvider,
    logViewProvider: LogViewProvider,
    fileHistoryProvider: FileHistoryProvider
): void {
    const commands = new CommandRegistry(
        context,
        gitService,
        blameController,
        branchTreeProvider,
        logViewProvider,
        fileHistoryProvider
    );
    commands.registerAll();
}

/**
 * Type for VS Code command handler - using unknown for type safety
 */
type CommandHandler = (...args: unknown[]) => Promise<void>;

/**
 * Centralized command registry to reduce boilerplate and improve maintainability
 */
class CommandRegistry {
    constructor(
        private readonly context: vscode.ExtensionContext,
        private readonly gitService: GitService,
        private readonly blameController: BlameController,
        private readonly branchTreeProvider: BranchTreeProvider,
        private readonly logViewProvider: LogViewProvider,
        private readonly fileHistoryProvider: FileHistoryProvider
    ) {}

    registerAll(): void {
        this.registerNavigationCommands();
        this.registerBranchCommands();
        this.registerCommitCommands();
        this.registerRemoteCommands();
        this.registerRefreshCommands();
    }

    private register(commandId: string, handler: CommandHandler): void {
        this.context.subscriptions.push(
            vscode.commands.registerCommand(commandId, handler)
        );
    }

    private registerNavigationCommands(): void {
        // Show Git Log
        this.register('gitj.showLog', async () => {
            await vscode.commands.executeCommand('gitj.log.focus');
        });

        // Show Branch Log (when clicking a branch in tree)
        this.register('gitj.showBranchLog', async (item?: unknown) => {
            const branchItem = item as BranchItem | undefined;
            if (branchItem?.branch) {
                // Filter log by the selected branch
                this.logViewProvider.setBranchFilter(branchItem.branch.name);
            }
            await vscode.commands.executeCommand('gitj.log.focus');
        });

        // Toggle Blame Annotations
        this.register('gitj.toggleBlame', async () => {
            const editor = vscode.window.activeTextEditor;
            if (editor) {
                await this.blameController.toggle(editor);
            }
        });

        // Show File History
        this.register('gitj.showFileHistory', async () => {
            const editor = vscode.window.activeTextEditor;
            if (editor) {
                this.fileHistoryProvider.setFile(editor.document.uri);
                await vscode.commands.executeCommand('gitj.fileHistory.focus');
            }
        });
    }

    private registerBranchCommands(): void {
        // Checkout Branch
        this.register('gitj.checkout', async (item?: unknown) => {
            const branchItem = item as BranchItem | string | undefined;
            const branchName = await resolveBranchName(this.gitService, branchItem, {
                placeholder: 'Select branch to checkout'
            });

            if (branchName) {
                await executeGitOperation(
                    () => this.gitService.checkout(branchName),
                    `Checked out ${branchName}`,
                    'Failed to checkout'
                );
            }
        });

        // Create Branch
        this.register('gitj.createBranch', async () => {
            const name = await vscode.window.showInputBox({
                prompt: 'Enter new branch name',
                placeHolder: 'feature/my-branch',
                validateInput: (value) => {
                    if (!value || !value.trim()) {
                        return 'Branch name cannot be empty';
                    }
                    if (value.includes(' ')) {
                        return 'Branch name cannot contain spaces';
                    }
                    return null;
                }
            });

            if (name) {
                await executeGitOperation(
                    () => this.gitService.createBranch(name),
                    `Created and checked out branch ${name}`,
                    'Failed to create branch'
                );
            }
        });

        // Delete Branch
        this.register('gitj.deleteBranch', async (item?: unknown) => {
            const branchItem = item as BranchItem | undefined;
            const branchName = await resolveBranchName(this.gitService, branchItem, {
                placeholder: 'Select branch to delete',
                filter: (b) => !b.isRemote && !b.isCurrent
            });

            if (branchName) {
                const confirmed = await confirmAction(
                    `Are you sure you want to delete branch "${branchName}"?`,
                    'Delete'
                );

                if (confirmed) {
                    await executeGitOperation(
                        () => this.gitService.deleteBranch(branchName),
                        `Deleted branch ${branchName}`,
                        'Failed to delete branch'
                    );
                }
            }
        });

        // Merge Branch
        this.register('gitj.mergeBranch', async (item?: unknown) => {
            const branchItem = item as BranchItem | undefined;
            const branchName = await resolveBranchName(this.gitService, branchItem, {
                placeholder: 'Select branch to merge into current branch',
                filter: (b) => !b.isCurrent
            });

            if (branchName) {
                await executeGitOperation(
                    () => this.gitService.merge(branchName),
                    `Merged ${branchName}`,
                    'Failed to merge'
                );
            }
        });

        // Rebase Branch
        this.register('gitj.rebaseBranch', async (item?: unknown) => {
            const branchItem = item as BranchItem | undefined;
            const branchName = await resolveBranchName(this.gitService, branchItem, {
                placeholder: 'Select branch to rebase onto',
                filter: (b) => !b.isCurrent
            });

            if (branchName) {
                await executeGitOperation(
                    () => this.gitService.rebase(branchName),
                    `Rebased onto ${branchName}`,
                    'Failed to rebase'
                );
            }
        });

        // Compare with Branch
        this.register('gitj.compareWithBranch', async (item?: unknown) => {
            const branchItem = item as BranchItem | undefined;
            const branchName = await resolveBranchName(this.gitService, branchItem, {
                placeholder: 'Select branch to compare'
            });

            if (branchName) {
                await vscode.commands.executeCommand('git.viewDiff', branchName);
            }
        });
    }

    private registerCommitCommands(): void {
        // Copy Commit Hash
        this.register('gitj.copyCommitHash', async (arg?: unknown) => {
            const hash = arg as string | undefined;
            if (hash) {
                await vscode.env.clipboard.writeText(hash);
                vscode.window.showInformationMessage(`Copied ${shortHash(hash)} to clipboard`);
            }
        });

        // Cherry Pick
        this.register('gitj.cherryPick', async (arg?: unknown) => {
            const hash = arg as string | undefined;
            if (hash) {
                await executeGitOperation(
                    () => this.gitService.cherryPick(hash),
                    `Cherry-picked ${shortHash(hash)}`,
                    'Failed to cherry-pick'
                );
            }
        });

        // Revert Commit
        this.register('gitj.revertCommit', async (arg?: unknown) => {
            const hash = arg as string | undefined;
            if (hash) {
                await executeGitOperation(
                    () => this.gitService.revert(hash),
                    `Reverted ${shortHash(hash)}`,
                    'Failed to revert'
                );
            }
        });

        // Show Commit Details
        this.register('gitj.showCommitDetails', async (arg?: unknown) => {
            const hash = arg as string | undefined;
            if (!hash) {
                return;
            }

            try {
                const details = await this.gitService.getCommitDetails(hash);
                const content = formatCommitDetails(details);

                const doc = await vscode.workspace.openTextDocument({
                    language: 'diff',
                    content
                });

                await vscode.window.showTextDocument(doc, { preview: true });
            } catch (error) {
                vscode.window.showErrorMessage(`Failed to show commit: ${getErrorMessage(error as Error)}`);
            }
        });
    }

    private registerRemoteCommands(): void {
        // Fetch
        this.register('gitj.fetch', async () => {
            try {
                await executeWithProgress('Fetching...', () => this.gitService.fetch());
                vscode.window.showInformationMessage('Fetch completed');
            } catch (error) {
                vscode.window.showErrorMessage(`Failed to fetch: ${getErrorMessage(error as Error)}`);
            }
        });

        // Pull
        this.register('gitj.pull', async () => {
            try {
                await executeWithProgress('Pulling...', () => this.gitService.pull());
                vscode.window.showInformationMessage('Pull completed');
            } catch (error) {
                vscode.window.showErrorMessage(`Failed to pull: ${getErrorMessage(error as Error)}`);
            }
        });

        // Push
        this.register('gitj.push', async () => {
            try {
                await executeWithProgress('Pushing...', () => this.gitService.push());
                vscode.window.showInformationMessage('Push completed');
            } catch (error) {
                vscode.window.showErrorMessage(`Failed to push: ${getErrorMessage(error as Error)}`);
            }
        });
    }

    private registerRefreshCommands(): void {
        // Refresh Log
        this.register('gitj.refreshLog', async () => {
            await this.logViewProvider.refresh();
        });

        // Refresh Branches
        this.register('gitj.refreshBranches', async () => {
            await this.branchTreeProvider.refresh();
        });
    }
}



