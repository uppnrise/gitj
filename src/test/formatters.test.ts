import * as assert from 'assert';
import {
    formatDate,
    formatRelativeDate,
    truncateString,
    shortHash,
    formatCommitDetails,
    parseTrackingInfo
} from '../utils/formatters';
import { GitCommit, GitFileChange } from '../services/gitService';

suite('Formatters Test Suite', () => {

    suite('formatDate', () => {
        const testDate = new Date(2024, 5, 15); // June 15, 2024

        test('should format date with DD.MM.YYYY pattern', () => {
            const result = formatDate(testDate, 'DD.MM.YYYY');
            assert.strictEqual(result, '15.06.2024');
        });

        test('should format date with MM/DD/YYYY pattern', () => {
            const result = formatDate(testDate, 'MM/DD/YYYY');
            assert.strictEqual(result, '06/15/2024');
        });

        test('should format date with YYYY-MM-DD pattern', () => {
            const result = formatDate(testDate, 'YYYY-MM-DD');
            assert.strictEqual(result, '2024-06-15');
        });

        test('should pad single digit days and months', () => {
            const singleDigitDate = new Date(2024, 0, 5); // January 5, 2024
            const result = formatDate(singleDigitDate, 'DD.MM.YYYY');
            assert.strictEqual(result, '05.01.2024');
        });
    });

    suite('formatRelativeDate', () => {
        test('should return "Just now" for dates less than a minute ago', () => {
            const now = new Date();
            const result = formatRelativeDate(now);
            assert.strictEqual(result, 'Just now');
        });

        test('should return minutes ago for dates less than an hour ago', () => {
            const date = new Date(Date.now() - 5 * 60 * 1000); // 5 minutes ago
            const result = formatRelativeDate(date);
            assert.strictEqual(result, '5 minutes ago');
        });

        test('should return "1 minute ago" for singular', () => {
            const date = new Date(Date.now() - 1 * 60 * 1000); // 1 minute ago
            const result = formatRelativeDate(date);
            assert.strictEqual(result, '1 minute ago');
        });

        test('should return hours ago for dates less than a day ago', () => {
            const date = new Date(Date.now() - 3 * 60 * 60 * 1000); // 3 hours ago
            const result = formatRelativeDate(date);
            assert.strictEqual(result, '3 hours ago');
        });

        test('should return days ago for dates less than a week ago', () => {
            const date = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000); // 5 days ago
            const result = formatRelativeDate(date);
            assert.strictEqual(result, '5 days ago');
        });
    });

    suite('truncateString', () => {
        test('should not truncate strings shorter than maxLength', () => {
            const result = truncateString('hello', 10);
            assert.strictEqual(result, 'hello');
        });

        test('should truncate strings longer than maxLength', () => {
            const result = truncateString('hello world', 8);
            assert.strictEqual(result, 'hello w…');
        });

        test('should pad strings when pad is true', () => {
            const result = truncateString('hi', 5, true);
            assert.strictEqual(result, 'hi   ');
            assert.strictEqual(result.length, 5);
        });

        test('should not pad when pad is false', () => {
            const result = truncateString('hi', 5, false);
            assert.strictEqual(result, 'hi');
        });

        test('should truncate exactly at maxLength with ellipsis', () => {
            const result = truncateString('abcdefghij', 5);
            assert.strictEqual(result.length, 5);
            assert.strictEqual(result, 'abcd…');
        });

        test('should handle empty strings', () => {
            const result = truncateString('', 5);
            assert.strictEqual(result, '');
        });

        test('should handle exact length strings', () => {
            const result = truncateString('hello', 5);
            assert.strictEqual(result, 'hello');
        });
    });

    suite('shortHash', () => {
        test('should return first 8 characters of hash by default', () => {
            const hash = 'abcdef1234567890';
            const result = shortHash(hash);
            assert.strictEqual(result, 'abcdef12');
        });

        test('should return custom length of hash', () => {
            const hash = 'abcdef1234567890';
            const result = shortHash(hash, 6);
            assert.strictEqual(result, 'abcdef');
        });

        test('should handle hashes shorter than requested length', () => {
            const hash = 'abc';
            const result = shortHash(hash, 8);
            assert.strictEqual(result, 'abc');
        });

        test('should handle empty hash', () => {
            const result = shortHash('');
            assert.strictEqual(result, '');
        });
    });

    suite('formatCommitDetails', () => {
        test('should format commit details correctly', () => {
            const commit: GitCommit = {
                hash: 'abcdef1234567890abcdef1234567890abcdef12',
                shortHash: 'abcdef12',
                message: 'Add new feature',
                author: 'John Doe',
                authorEmail: 'john@example.com',
                date: new Date('2024-06-15T10:30:00'),
                parents: ['parent1'],
                refs: []
            };

            const files: GitFileChange[] = [
                { path: 'src/file.ts', status: 'M', additions: 10, deletions: 5 }
            ];

            const details = {
                commit,
                files,
                diff: 'diff content here'
            };

            const result = formatCommitDetails(details);

            assert.ok(result.includes('Commit: abcdef1234567890'));
            assert.ok(result.includes('Author: John Doe <john@example.com>'));
            assert.ok(result.includes('Add new feature'));
            assert.ok(result.includes('src/file.ts'));
        });

        test('should handle empty files array', () => {
            const commit: GitCommit = {
                hash: 'abcdef1234567890',
                shortHash: 'abcdef12',
                message: 'Fix bug',
                author: 'Jane Doe',
                authorEmail: 'jane@example.com',
                date: new Date('2024-06-15T10:30:00'),
                parents: [],
                refs: []
            };

            const details = {
                commit,
                files: [],
                diff: ''
            };

            const result = formatCommitDetails(details);

            assert.ok(result.includes('Commit: abcdef1234567890'));
            assert.ok(result.includes('Fix bug'));
            assert.ok(result.includes('Changed files (0)'));
        });
    });

    suite('parseTrackingInfo', () => {
        test('should parse ahead count', () => {
            const result = parseTrackingInfo('[ahead 3]');
            assert.strictEqual(result.ahead, 3);
            assert.strictEqual(result.behind, 0);
        });

        test('should parse behind count', () => {
            const result = parseTrackingInfo('[behind 5]');
            assert.strictEqual(result.ahead, 0);
            assert.strictEqual(result.behind, 5);
        });

        test('should parse both ahead and behind', () => {
            const result = parseTrackingInfo('[ahead 2, behind 4]');
            assert.strictEqual(result.ahead, 2);
            assert.strictEqual(result.behind, 4);
        });

        test('should handle no tracking info', () => {
            const result = parseTrackingInfo('');
            assert.strictEqual(result.ahead, 0);
            assert.strictEqual(result.behind, 0);
        });

        test('should handle malformed tracking info', () => {
            const result = parseTrackingInfo('invalid');
            assert.strictEqual(result.ahead, 0);
            assert.strictEqual(result.behind, 0);
        });
    });
});
