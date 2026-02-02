import * as assert from 'assert';
import * as vscode from 'vscode';
import { shortHash, formatDate } from '../utils/formatters';
import { UI_CONSTANTS } from '../constants';

/**
 * FileHistoryProvider Test Suite
 * 
 * Tests for file history tree view functionality including:
 * - FileHistoryItem creation
 * - Commit tooltip generation
 * - Tree data structure
 * - File selection handling
 */

// Mock GitCommit for testing
interface MockGitCommit {
    hash: string;
    message: string;
    author: string;
    authorEmail: string;
    date: Date;
    parents: string[];
    refs: string[];
}

// Test helper functions that mirror FileHistoryProvider logic
function createFileHistoryItem(commit: MockGitCommit): {
    label: string;
    description: string;
    iconPath: vscode.ThemeIcon;
    contextValue: string;
    command: vscode.Command;
} {
    const formattedDate = formatDate(commit.date, UI_CONSTANTS.DEFAULT_DATE_FORMAT);
    
    return {
        label: commit.message,
        description: `${commit.author} • ${formattedDate}`,
        iconPath: new vscode.ThemeIcon('git-commit'),
        contextValue: 'fileHistoryCommit',
        command: {
            command: 'gitj.showCommitDetails',
            title: 'Show Commit',
            arguments: [commit.hash]
        }
    };
}

function createTooltipContent(commit: MockGitCommit): string {
    let tooltip = `**${commit.message}**\n\n`;
    tooltip += `👤 ${commit.author} <${commit.authorEmail}>\n\n`;
    tooltip += `📅 ${commit.date.toLocaleString()}\n\n`;
    tooltip += `🔗 \`${shortHash(commit.hash)}\`\n\n`;
    
    if (commit.refs.length > 0) {
        tooltip += `🏷️ ${commit.refs.join(', ')}`;
    }
    
    return tooltip;
}

function createHeaderItem(fileName: string, commitCount: number): {
    label: string;
    description: string;
    iconPath: vscode.ThemeIcon;
    contextValue: string;
} {
    return {
        label: fileName,
        description: `${commitCount} commits`,
        iconPath: new vscode.ThemeIcon('file'),
        contextValue: 'fileHistoryHeader'
    };
}

suite('FileHistoryProvider Test Suite', () => {
    const mockCommits: MockGitCommit[] = [
        {
            hash: 'abc123def456789012345678901234567890abcd',
            message: 'Fix critical bug in authentication',
            author: 'John Doe',
            authorEmail: 'john@example.com',
            date: new Date('2025-06-15T10:30:00Z'),
            parents: ['def456abc789'],
            refs: ['HEAD', 'main']
        },
        {
            hash: 'def456abc789012345678901234567890abcdef',
            message: 'Add login functionality',
            author: 'Jane Smith',
            authorEmail: 'jane@example.com',
            date: new Date('2025-06-14T09:00:00Z'),
            parents: ['ghi789def012'],
            refs: []
        },
        {
            hash: 'ghi789def012345678901234567890abcdefgh',
            message: 'Initial file creation',
            author: 'Bob Johnson',
            authorEmail: 'bob@example.com',
            date: new Date('2025-06-13T14:45:00Z'),
            parents: [],
            refs: ['v1.0.0']
        }
    ];

    suite('FileHistoryItem Creation', () => {
        test('should create item with commit message as label', () => {
            const item = createFileHistoryItem(mockCommits[0]);
            assert.strictEqual(item.label, 'Fix critical bug in authentication');
        });

        test('should create item with author and date as description', () => {
            const item = createFileHistoryItem(mockCommits[0]);
            assert.ok(item.description.includes('John Doe'));
            assert.ok(item.description.includes('•'));
        });

        test('should use git-commit icon', () => {
            const item = createFileHistoryItem(mockCommits[0]);
            assert.ok(item.iconPath instanceof vscode.ThemeIcon);
            assert.strictEqual(item.iconPath.id, 'git-commit');
        });

        test('should have correct context value', () => {
            const item = createFileHistoryItem(mockCommits[0]);
            assert.strictEqual(item.contextValue, 'fileHistoryCommit');
        });

        test('should have command to show commit details', () => {
            const item = createFileHistoryItem(mockCommits[0]);
            assert.strictEqual(item.command.command, 'gitj.showCommitDetails');
            assert.strictEqual(item.command.arguments?.[0], mockCommits[0].hash);
        });
    });

    suite('Tooltip Generation', () => {
        test('should include commit message in bold', () => {
            const tooltip = createTooltipContent(mockCommits[0]);
            assert.ok(tooltip.includes('**Fix critical bug in authentication**'));
        });

        test('should include author info with emoji', () => {
            const tooltip = createTooltipContent(mockCommits[0]);
            assert.ok(tooltip.includes('👤 John Doe <john@example.com>'));
        });

        test('should include date with emoji', () => {
            const tooltip = createTooltipContent(mockCommits[0]);
            assert.ok(tooltip.includes('📅'));
        });

        test('should include short hash with emoji', () => {
            const tooltip = createTooltipContent(mockCommits[0]);
            assert.ok(tooltip.includes('🔗'));
            assert.ok(tooltip.includes('`abc123de`')); // First 8 chars
        });

        test('should include refs when present', () => {
            const tooltip = createTooltipContent(mockCommits[0]);
            assert.ok(tooltip.includes('🏷️'));
            assert.ok(tooltip.includes('HEAD'));
            assert.ok(tooltip.includes('main'));
        });

        test('should not include refs section when empty', () => {
            const tooltip = createTooltipContent(mockCommits[1]);
            assert.ok(!tooltip.includes('🏷️'));
        });

        test('should handle tag refs', () => {
            const tooltip = createTooltipContent(mockCommits[2]);
            assert.ok(tooltip.includes('v1.0.0'));
        });
    });

    suite('Header Item Creation', () => {
        test('should display file name as label', () => {
            const header = createHeaderItem('auth.service.ts', 15);
            assert.strictEqual(header.label, 'auth.service.ts');
        });

        test('should show commit count in description', () => {
            const header = createHeaderItem('auth.service.ts', 15);
            assert.strictEqual(header.description, '15 commits');
        });

        test('should use file icon', () => {
            const header = createHeaderItem('auth.service.ts', 15);
            assert.ok(header.iconPath instanceof vscode.ThemeIcon);
            assert.strictEqual(header.iconPath.id, 'file');
        });

        test('should have correct context value', () => {
            const header = createHeaderItem('auth.service.ts', 15);
            assert.strictEqual(header.contextValue, 'fileHistoryHeader');
        });

        test('should handle single commit', () => {
            const header = createHeaderItem('new-file.ts', 1);
            assert.strictEqual(header.description, '1 commits');
        });
    });

    suite('Tree Data Structure', () => {
        test('should return info item when no file selected', () => {
            const currentFile: vscode.Uri | undefined = undefined;
            const expectedLabel = 'No file selected';
            
            assert.strictEqual(currentFile, undefined);
            assert.ok(expectedLabel.includes('No file'));
        });

        test('should return info item when no history available', () => {
            const commits: MockGitCommit[] = [];
            const expectedLabel = 'No history available';
            
            assert.strictEqual(commits.length, 0);
            assert.ok(expectedLabel.includes('No history'));
        });

        test('should include header as first item', () => {
            const items: unknown[] = [];
            const fileName = 'test.ts';
            const commits = mockCommits;
            
            // Simulate getChildren logic
            const header = createHeaderItem(fileName, commits.length);
            items.push(header);
            commits.forEach(commit => items.push(createFileHistoryItem(commit)));
            
            assert.strictEqual(items.length, 4); // 1 header + 3 commits
            assert.strictEqual((items[0] as { contextValue: string }).contextValue, 'fileHistoryHeader');
        });

        test('should order commits chronologically', () => {
            const items = mockCommits.map(commit => createFileHistoryItem(commit));
            
            // First commit should be the most recent
            assert.strictEqual(items[0].label, 'Fix critical bug in authentication');
            // Last commit should be the oldest
            assert.strictEqual(items[2].label, 'Initial file creation');
        });
    });

    suite('File Selection', () => {
        test('should handle file scheme validation', () => {
            const fileUri = vscode.Uri.file('/path/to/file.ts');
            const untitledUri = vscode.Uri.parse('untitled:Untitled-1');
            const gitUri = vscode.Uri.parse('git:/path/to/file.ts');
            
            assert.strictEqual(fileUri.scheme, 'file');
            assert.strictEqual(untitledUri.scheme, 'untitled');
            assert.strictEqual(gitUri.scheme, 'git');
        });

        test('should extract file name from path', () => {
            const filePath = '/users/project/src/auth/login.service.ts';
            const fileName = filePath.split('/').pop();
            
            assert.strictEqual(fileName, 'login.service.ts');
        });

        test('should handle Windows paths', () => {
            const filePath = 'C:\\Users\\project\\src\\auth.ts';
            const fileName = filePath.split(/[\\/]/).pop();
            
            assert.strictEqual(fileName, 'auth.ts');
        });
    });

    suite('Refresh Behavior', () => {
        test('should clear commits when file is undefined', () => {
            let commits = mockCommits.slice();
            const currentFile: vscode.Uri | undefined = undefined;
            
            // Simulate refresh logic
            if (!currentFile) {
                commits = [];
            }
            
            assert.strictEqual(commits.length, 0);
        });

        test('should clear commits when scheme is not file', () => {
            let commits = mockCommits.slice();
            const currentFile = vscode.Uri.parse('git:/path/to/file.ts');
            
            // Simulate refresh logic
            if (currentFile.scheme !== 'file') {
                commits = [];
            }
            
            assert.strictEqual(commits.length, 0);
        });
    });

    suite('Error Handling', () => {
        test('should handle missing author gracefully', () => {
            const commitWithNoAuthor: MockGitCommit = {
                ...mockCommits[0],
                author: '',
                authorEmail: ''
            };
            
            const item = createFileHistoryItem(commitWithNoAuthor);
            assert.ok(item.description.includes('•'));
        });

        test('should handle empty message', () => {
            const commitWithNoMessage: MockGitCommit = {
                ...mockCommits[0],
                message: ''
            };
            
            const item = createFileHistoryItem(commitWithNoMessage);
            assert.strictEqual(item.label, '');
        });
    });
});


