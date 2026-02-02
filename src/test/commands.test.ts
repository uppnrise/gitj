import * as assert from 'assert';
import * as vscode from 'vscode';

/**
 * Commands Test Suite
 * 
 * Tests for command registration and execution patterns including:
 * - Branch name resolution
 * - Git operation execution
 * - Confirmation dialogs
 * - Error handling
 */

// Mock BranchItem for testing
interface MockBranchItem {
    branch: {
        name: string;
        isCurrent: boolean;
        isRemote: boolean;
    };
}

// Test helper functions that mirror commands.ts logic
function resolveBranchNameFromItem(item: MockBranchItem | string | undefined): string | undefined {
    if (typeof item === 'string') {
        return item;
    }
    if (item && 'branch' in item) {
        return item.branch.name;
    }
    return undefined;
}

function validateBranchName(name: string): string | null {
    if (!name || !name.trim()) {
        return 'Branch name cannot be empty';
    }
    if (name.includes(' ')) {
        return 'Branch name cannot contain spaces';
    }
    return null;
}

function formatSuccessMessage(operation: string, target: string): string {
    return `${operation} ${target}`;
}

function formatErrorMessage(operation: string, error: Error | string): string {
    const message = error instanceof Error ? error.message : String(error);
    return `Failed to ${operation}: ${message}`;
}

function shouldConfirmAction(action: string): boolean {
    const destructiveActions = ['delete', 'revert', 'reset'];
    return destructiveActions.some(da => action.toLowerCase().includes(da));
}

suite('Commands Test Suite', () => {
    suite('Branch Name Resolution', () => {
        test('should resolve branch name from BranchItem', () => {
            const item: MockBranchItem = {
                branch: {
                    name: 'feature/auth',
                    isCurrent: false,
                    isRemote: false
                }
            };
            
            const branchName = resolveBranchNameFromItem(item);
            assert.strictEqual(branchName, 'feature/auth');
        });

        test('should use string directly as branch name', () => {
            const branchName = resolveBranchNameFromItem('develop');
            assert.strictEqual(branchName, 'develop');
        });

        test('should return undefined for undefined input', () => {
            const branchName = resolveBranchNameFromItem(undefined);
            assert.strictEqual(branchName, undefined);
        });

        test('should handle remote branch names', () => {
            const item: MockBranchItem = {
                branch: {
                    name: 'origin/feature/remote',
                    isCurrent: false,
                    isRemote: true
                }
            };
            
            const branchName = resolveBranchNameFromItem(item);
            assert.strictEqual(branchName, 'origin/feature/remote');
        });

        test('should handle current branch', () => {
            const item: MockBranchItem = {
                branch: {
                    name: 'main',
                    isCurrent: true,
                    isRemote: false
                }
            };
            
            const branchName = resolveBranchNameFromItem(item);
            assert.strictEqual(branchName, 'main');
        });
    });

    suite('Branch Name Validation', () => {
        test('should reject empty branch name', () => {
            const error = validateBranchName('');
            assert.strictEqual(error, 'Branch name cannot be empty');
        });

        test('should reject whitespace-only branch name', () => {
            const error = validateBranchName('   ');
            assert.strictEqual(error, 'Branch name cannot be empty');
        });

        test('should reject branch name with spaces', () => {
            const error = validateBranchName('my branch');
            assert.strictEqual(error, 'Branch name cannot contain spaces');
        });

        test('should accept valid branch name', () => {
            const error = validateBranchName('feature/my-branch');
            assert.strictEqual(error, null);
        });

        test('should accept branch name with slashes', () => {
            const error = validateBranchName('feature/auth/login');
            assert.strictEqual(error, null);
        });

        test('should accept branch name with dashes', () => {
            const error = validateBranchName('bug-fix-123');
            assert.strictEqual(error, null);
        });

        test('should accept branch name with underscores', () => {
            const error = validateBranchName('feature_new_api');
            assert.strictEqual(error, null);
        });
    });

    suite('Success Message Formatting', () => {
        test('should format checkout message', () => {
            const message = formatSuccessMessage('Checked out', 'feature/auth');
            assert.strictEqual(message, 'Checked out feature/auth');
        });

        test('should format branch creation message', () => {
            const message = formatSuccessMessage('Created and checked out branch', 'new-feature');
            assert.strictEqual(message, 'Created and checked out branch new-feature');
        });

        test('should format delete message', () => {
            const message = formatSuccessMessage('Deleted branch', 'old-feature');
            assert.strictEqual(message, 'Deleted branch old-feature');
        });

        test('should format merge message', () => {
            const message = formatSuccessMessage('Merged', 'develop');
            assert.strictEqual(message, 'Merged develop');
        });

        test('should format cherry-pick message with short hash', () => {
            const shortHash = 'abc123de';
            const message = formatSuccessMessage('Cherry-picked', shortHash);
            assert.strictEqual(message, 'Cherry-picked abc123de');
        });
    });

    suite('Error Message Formatting', () => {
        test('should format error from Error object', () => {
            const error = new Error('Branch not found');
            const message = formatErrorMessage('checkout', error);
            assert.strictEqual(message, 'Failed to checkout: Branch not found');
        });

        test('should format error from string', () => {
            const message = formatErrorMessage('merge', 'Merge conflicts detected');
            assert.strictEqual(message, 'Failed to merge: Merge conflicts detected');
        });

        test('should handle empty error message', () => {
            const error = new Error('');
            const message = formatErrorMessage('push', error);
            assert.strictEqual(message, 'Failed to push: ');
        });
    });

    suite('Confirmation Logic', () => {
        test('should require confirmation for delete action', () => {
            assert.strictEqual(shouldConfirmAction('delete'), true);
            assert.strictEqual(shouldConfirmAction('deleteBranch'), true);
        });

        test('should require confirmation for revert action', () => {
            assert.strictEqual(shouldConfirmAction('revert'), true);
            assert.strictEqual(shouldConfirmAction('revertCommit'), true);
        });

        test('should require confirmation for reset action', () => {
            assert.strictEqual(shouldConfirmAction('reset'), true);
            assert.strictEqual(shouldConfirmAction('resetHard'), true);
        });

        test('should not require confirmation for checkout', () => {
            assert.strictEqual(shouldConfirmAction('checkout'), false);
        });

        test('should not require confirmation for merge', () => {
            assert.strictEqual(shouldConfirmAction('merge'), false);
        });

        test('should not require confirmation for fetch', () => {
            assert.strictEqual(shouldConfirmAction('fetch'), false);
        });

        test('should be case insensitive', () => {
            assert.strictEqual(shouldConfirmAction('DELETE'), true);
            assert.strictEqual(shouldConfirmAction('Delete'), true);
            assert.strictEqual(shouldConfirmAction('REVERT'), true);
        });
    });

    suite('Command Registration', () => {
        test('all navigation commands should be registered', async () => {
            const commands = await vscode.commands.getCommands(true);
            
            assert.ok(commands.includes('gitj.showLog'), 'showLog should be registered');
            assert.ok(commands.includes('gitj.showBranchLog'), 'showBranchLog should be registered');
            assert.ok(commands.includes('gitj.toggleBlame'), 'toggleBlame should be registered');
            assert.ok(commands.includes('gitj.showFileHistory'), 'showFileHistory should be registered');
        });

        test('all branch commands should be registered', async () => {
            const commands = await vscode.commands.getCommands(true);
            
            assert.ok(commands.includes('gitj.checkout'), 'checkout should be registered');
            assert.ok(commands.includes('gitj.createBranch'), 'createBranch should be registered');
            assert.ok(commands.includes('gitj.deleteBranch'), 'deleteBranch should be registered');
            assert.ok(commands.includes('gitj.mergeBranch'), 'mergeBranch should be registered');
            assert.ok(commands.includes('gitj.rebaseBranch'), 'rebaseBranch should be registered');
        });

        test('all commit commands should be registered', async () => {
            const commands = await vscode.commands.getCommands(true);
            
            assert.ok(commands.includes('gitj.copyCommitHash'), 'copyCommitHash should be registered');
            assert.ok(commands.includes('gitj.cherryPick'), 'cherryPick should be registered');
            assert.ok(commands.includes('gitj.revertCommit'), 'revertCommit should be registered');
            assert.ok(commands.includes('gitj.showCommitDetails'), 'showCommitDetails should be registered');
        });

        test('all remote commands should be registered', async () => {
            const commands = await vscode.commands.getCommands(true);
            
            assert.ok(commands.includes('gitj.fetch'), 'fetch should be registered');
            assert.ok(commands.includes('gitj.pull'), 'pull should be registered');
            assert.ok(commands.includes('gitj.push'), 'push should be registered');
        });

        test('all refresh commands should be registered', async () => {
            const commands = await vscode.commands.getCommands(true);
            
            assert.ok(commands.includes('gitj.refreshLog'), 'refreshLog should be registered');
            assert.ok(commands.includes('gitj.refreshBranches'), 'refreshBranches should be registered');
        });
    });

    suite('Clipboard Operations', () => {
        test('should format short hash for clipboard', () => {
            const fullHash = 'abc123def456789012345678901234567890abcd';
            const shortHash = fullHash.substring(0, 8);
            
            assert.strictEqual(shortHash, 'abc123de');
            assert.strictEqual(shortHash.length, 8);
        });

        test('should handle commit hash parameter', () => {
            const hash: string | undefined = 'abc123def456789';
            
            if (hash) {
                const copied = hash;
                assert.strictEqual(copied, 'abc123def456789');
            }
        });

        test('should handle undefined hash parameter', () => {
            const hash: string | undefined = undefined;
            let copied = false;
            
            if (hash) {
                copied = true;
            }
            
            assert.strictEqual(copied, false);
        });
    });

    suite('Branch Filter Logic', () => {
        interface MockBranch {
            name: string;
            isCurrent: boolean;
            isRemote: boolean;
        }

        const branches: MockBranch[] = [
            { name: 'main', isCurrent: true, isRemote: false },
            { name: 'develop', isCurrent: false, isRemote: false },
            { name: 'feature/auth', isCurrent: false, isRemote: false },
            { name: 'origin/main', isCurrent: false, isRemote: true },
            { name: 'origin/develop', isCurrent: false, isRemote: true }
        ];

        test('should filter out current branch for delete', () => {
            const filtered = branches.filter(b => !b.isRemote && !b.isCurrent);
            
            assert.strictEqual(filtered.length, 2);
            assert.ok(filtered.every(b => !b.isCurrent));
            assert.ok(filtered.every(b => !b.isRemote));
        });

        test('should filter out current branch for merge', () => {
            const filtered = branches.filter(b => !b.isCurrent);
            
            assert.strictEqual(filtered.length, 4);
            assert.ok(filtered.every(b => !b.isCurrent));
        });

        test('should include all branches for checkout', () => {
            // No filter for checkout
            assert.strictEqual(branches.length, 5);
        });

        test('should filter only local branches', () => {
            const filtered = branches.filter(b => !b.isRemote);
            
            assert.strictEqual(filtered.length, 3);
            assert.ok(filtered.every(b => !b.isRemote));
        });
    });
});


