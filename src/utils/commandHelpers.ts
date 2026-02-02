import * as vscode from 'vscode';
import { GitService, GitBranch } from '../services/gitService';
import { BranchItem } from '../features/branches/branchTreeProvider';
import { getErrorMessage } from '../constants';

/**
 * Quick pick item for branch selection
 */
interface BranchQuickPickItem extends vscode.QuickPickItem {
    branch: GitBranch;
}

/**
 * Options for branch selection
 */
export interface BranchSelectionOptions {
    /** Placeholder text for the quick pick */
    placeholder: string;
    /** Filter function to exclude certain branches */
    filter?: (branch: GitBranch) => boolean;
    /** Whether to include remote branches */
    includeRemote?: boolean;
}

/**
 * Resolves a branch name from various input types
 * Handles BranchItem, string, or shows quick pick if no input
 */
export async function resolveBranchName(
    gitService: GitService,
    item: BranchItem | string | undefined,
    options: BranchSelectionOptions
): Promise<string | undefined> {
    // Direct string input
    if (typeof item === 'string') {
        return item;
    }

    // BranchItem from tree view
    if (item instanceof BranchItem) {
        return item.branch.name;
    }

    // No input - show quick pick
    return showBranchQuickPick(gitService, options);
}

/**
 * Shows a quick pick dialog for branch selection
 */
export async function showBranchQuickPick(
    gitService: GitService,
    options: BranchSelectionOptions
): Promise<string | undefined> {
    const branches = await gitService.getBranches();

    let filteredBranches = branches;

    // Apply custom filter if provided
    if (options.filter) {
        filteredBranches = filteredBranches.filter(options.filter);
    }

    // Filter out remote branches if not included
    if (!options.includeRemote) {
        // Keep both local and remote by default
    }

    const items: BranchQuickPickItem[] = filteredBranches.map(b => ({
        label: b.name,
        description: getBranchDescription(b),
        branch: b
    }));

    const selected = await vscode.window.showQuickPick(items, {
        placeHolder: options.placeholder
    });

    return selected?.branch.name;
}

/**
 * Gets a description string for a branch
 */
function getBranchDescription(branch: GitBranch): string {
    if (branch.isCurrent) {
        return '(current)';
    }
    if (branch.isRemote) {
        return '(remote)';
    }
    return '';
}

/**
 * Executes a git operation with standardized error handling
 * @returns The result if successful, null if the operation failed
 */
export async function executeGitOperation<T>(
    operation: () => Promise<T>,
    successMessage: string,
    errorPrefix: string
): Promise<T | null> {
    try {
        const result = await operation();
        vscode.window.showInformationMessage(successMessage);
        return result;
    } catch (error) {
        vscode.window.showErrorMessage(`${errorPrefix}: ${getErrorMessage(error as Error)}`);
        return null;
    }
}

/**
 * Executes a git operation with progress indicator
 */
export async function executeWithProgress<T>(
    title: string,
    operation: () => Promise<T>
): Promise<T> {
    return vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title,
        cancellable: false
    }, async () => {
        return operation();
    });
}

/**
 * Shows a confirmation dialog
 */
export async function confirmAction(
    message: string,
    confirmLabel = 'Confirm'
): Promise<boolean> {
    const result = await vscode.window.showWarningMessage(
        message,
        { modal: true },
        confirmLabel
    );
    return result === confirmLabel;
}
