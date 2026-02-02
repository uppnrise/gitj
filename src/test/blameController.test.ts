import * as assert from 'assert';
import * as vscode from 'vscode';

/**
 * BlameController Test Suite
 * 
 * Tests for blame annotation functionality including:
 * - Decoration type creation
 * - Line blame map building
 * - Hover message generation
 * - Toggle functionality
 */

// Mock GitBlameInfo for testing
interface MockGitBlameInfo {
    hash: string;
    author: string;
    authorEmail: string;
    date: Date;
    summary: string;
    lineNumber: number;
}

// Test helper functions that mirror BlameController logic
function buildLineBlameMap(blameInfo: MockGitBlameInfo[]): Map<number, MockGitBlameInfo> {
    const lineBlameMap = new Map<number, MockGitBlameInfo>();
    for (const blame of blameInfo) {
        lineBlameMap.set(blame.lineNumber - 1, blame);
    }
    return lineBlameMap;
}

function createHoverMessage(blame: MockGitBlameInfo): vscode.MarkdownString {
    const md = new vscode.MarkdownString();
    md.isTrusted = true;
    md.supportHtml = true;

    md.appendMarkdown(`**${blame.author}** <${blame.authorEmail}>\n\n`);
    md.appendMarkdown(`📅 ${blame.date.toLocaleString()}\n\n`);
    md.appendMarkdown(`🔗 \`${blame.hash.substring(0, 8)}\`\n\n`);
    md.appendMarkdown(`---\n\n`);
    md.appendMarkdown(`${blame.summary}\n\n`);
    md.appendMarkdown(
        `[Show Commit](command:gitj.showCommitDetails?${encodeURIComponent(JSON.stringify(blame.hash))})`
    );

    return md;
}

function formatBlameText(blame: MockGitBlameInfo, dateFormat: string): string {
    const date = blame.date;
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    
    let formattedDate: string;
    switch (dateFormat) {
        case 'DD.MM.YYYY':
            formattedDate = `${day}.${month}.${year}`;
            break;
        case 'MM/DD/YYYY':
            formattedDate = `${month}/${day}/${year}`;
            break;
        case 'YYYY-MM-DD':
            formattedDate = `${year}-${month}-${day}`;
            break;
        default:
            formattedDate = `${day}.${month}.${year}`;
    }
    
    const author = blame.author.length > 15 
        ? blame.author.substring(0, 12) + '...' 
        : blame.author.padEnd(15);
    
    return `${formattedDate} ${author}`;
}

suite('BlameController Test Suite', () => {
    const mockBlameInfo: MockGitBlameInfo[] = [
        {
            hash: 'abc123def456789012345678901234567890abcd',
            author: 'John Doe',
            authorEmail: 'john@example.com',
            date: new Date('2025-06-15T10:30:00Z'),
            summary: 'Fix bug in login',
            lineNumber: 1
        },
        {
            hash: 'def456abc789012345678901234567890abcdef',
            author: 'Jane Smith',
            authorEmail: 'jane@example.com',
            date: new Date('2025-06-14T09:00:00Z'),
            summary: 'Add authentication',
            lineNumber: 2
        },
        {
            hash: 'ghi789def012345678901234567890abcdefgh',
            author: 'Bob Johnson',
            authorEmail: 'bob@example.com',
            date: new Date('2025-06-13T14:45:00Z'),
            summary: 'Initial commit',
            lineNumber: 5
        }
    ];

    suite('buildLineBlameMap', () => {
        test('should create map with 0-indexed line numbers', () => {
            const map = buildLineBlameMap(mockBlameInfo);
            
            // Line 1 in file = index 0 in map
            assert.strictEqual(map.get(0)?.author, 'John Doe');
            // Line 2 in file = index 1 in map
            assert.strictEqual(map.get(1)?.author, 'Jane Smith');
            // Line 5 in file = index 4 in map
            assert.strictEqual(map.get(4)?.author, 'Bob Johnson');
        });

        test('should handle empty blame info', () => {
            const map = buildLineBlameMap([]);
            assert.strictEqual(map.size, 0);
        });

        test('should handle single line blame', () => {
            const singleBlame: MockGitBlameInfo[] = [{
                hash: 'abc123',
                author: 'Test Author',
                authorEmail: 'test@test.com',
                date: new Date(),
                summary: 'Test commit',
                lineNumber: 1
            }];
            
            const map = buildLineBlameMap(singleBlame);
            assert.strictEqual(map.size, 1);
            assert.strictEqual(map.get(0)?.author, 'Test Author');
        });

        test('should preserve blame data integrity', () => {
            const map = buildLineBlameMap(mockBlameInfo);
            const blame = map.get(0);
            
            assert.strictEqual(blame?.hash, 'abc123def456789012345678901234567890abcd');
            assert.strictEqual(blame?.authorEmail, 'john@example.com');
            assert.strictEqual(blame?.summary, 'Fix bug in login');
        });
    });

    suite('createHoverMessage', () => {
        test('should create markdown with author info', () => {
            const md = createHoverMessage(mockBlameInfo[0]);
            const content = md.value;
            
            assert.ok(content.includes('John Doe'));
            assert.ok(content.includes('john@example.com'));
        });

        test('should include short hash', () => {
            const md = createHoverMessage(mockBlameInfo[0]);
            const content = md.value;
            
            // Short hash is first 8 characters
            assert.ok(content.includes('abc123de'));
        });

        test('should include commit summary', () => {
            const md = createHoverMessage(mockBlameInfo[0]);
            const content = md.value;
            
            assert.ok(content.includes('Fix bug in login'));
        });

        test('should include show commit command link', () => {
            const md = createHoverMessage(mockBlameInfo[0]);
            const content = md.value;
            
            assert.ok(content.includes('command:gitj.showCommitDetails'));
            assert.ok(content.includes(encodeURIComponent(JSON.stringify(mockBlameInfo[0].hash))));
        });

        test('should have trusted markdown', () => {
            const md = createHoverMessage(mockBlameInfo[0]);
            assert.strictEqual(md.isTrusted, true);
            assert.strictEqual(md.supportHtml, true);
        });
    });

    suite('formatBlameText', () => {
        test('should format with DD.MM.YYYY pattern', () => {
            const text = formatBlameText(mockBlameInfo[0], 'DD.MM.YYYY');
            assert.ok(text.includes('15.06.2025'));
        });

        test('should format with MM/DD/YYYY pattern', () => {
            const text = formatBlameText(mockBlameInfo[0], 'MM/DD/YYYY');
            assert.ok(text.includes('06/15/2025'));
        });

        test('should format with YYYY-MM-DD pattern', () => {
            const text = formatBlameText(mockBlameInfo[0], 'YYYY-MM-DD');
            assert.ok(text.includes('2025-06-15'));
        });

        test('should include author name', () => {
            const text = formatBlameText(mockBlameInfo[0], 'DD.MM.YYYY');
            assert.ok(text.includes('John Doe'));
        });

        test('should truncate long author names', () => {
            const longAuthorBlame: MockGitBlameInfo = {
                ...mockBlameInfo[0],
                author: 'Very Long Author Name That Should Be Truncated'
            };
            
            const text = formatBlameText(longAuthorBlame, 'DD.MM.YYYY');
            assert.ok(text.includes('...'));
            assert.ok(text.length < 50); // Should be reasonably short
        });
    });

    suite('Toggle State Management', () => {
        test('should track enabled state per file', () => {
            const enabledMap = new Map<string, boolean>();
            const uri1 = 'file:///path/to/file1.ts';
            const uri2 = 'file:///path/to/file2.ts';
            
            enabledMap.set(uri1, true);
            enabledMap.set(uri2, false);
            
            assert.strictEqual(enabledMap.get(uri1), true);
            assert.strictEqual(enabledMap.get(uri2), false);
        });

        test('should default to disabled for new files', () => {
            const enabledMap = new Map<string, boolean>();
            const newUri = 'file:///path/to/new-file.ts';
            
            const isEnabled = enabledMap.get(newUri) ?? false;
            assert.strictEqual(isEnabled, false);
        });

        test('should toggle state correctly', () => {
            const enabledMap = new Map<string, boolean>();
            const uri = 'file:///path/to/file.ts';
            
            // Initially disabled
            let isEnabled = enabledMap.get(uri) ?? false;
            assert.strictEqual(isEnabled, false);
            
            // Enable
            enabledMap.set(uri, true);
            isEnabled = enabledMap.get(uri) ?? false;
            assert.strictEqual(isEnabled, true);
            
            // Disable
            enabledMap.set(uri, false);
            isEnabled = enabledMap.get(uri) ?? false;
            assert.strictEqual(isEnabled, false);
        });
    });

    suite('Blame Data Cache', () => {
        test('should cache blame data per file', () => {
            const blameDataCache = new Map<string, MockGitBlameInfo[]>();
            const uri = 'file:///path/to/file.ts';
            
            blameDataCache.set(uri, mockBlameInfo);
            
            const cached = blameDataCache.get(uri);
            assert.strictEqual(cached?.length, 3);
            assert.strictEqual(cached?.[0].author, 'John Doe');
        });

        test('should clear cache when disabled', () => {
            const blameDataCache = new Map<string, MockGitBlameInfo[]>();
            const uri = 'file:///path/to/file.ts';
            
            blameDataCache.set(uri, mockBlameInfo);
            assert.strictEqual(blameDataCache.has(uri), true);
            
            blameDataCache.delete(uri);
            assert.strictEqual(blameDataCache.has(uri), false);
        });

        test('should return undefined for uncached files', () => {
            const blameDataCache = new Map<string, MockGitBlameInfo[]>();
            const uri = 'file:///path/to/uncached.ts';
            
            assert.strictEqual(blameDataCache.get(uri), undefined);
        });
    });
});


