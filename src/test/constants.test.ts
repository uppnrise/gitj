import * as assert from 'assert';
import { GIT_CONSTANTS, UI_CONSTANTS, COLORS, GRAPH_CONSTANTS, isGitExecError, getErrorMessage } from '../constants';

suite('Constants Test Suite', () => {

    suite('GIT_CONSTANTS', () => {
        test('should have valid default max commits', () => {
            assert.ok(GIT_CONSTANTS.DEFAULT_MAX_COMMITS > 0);
            assert.ok(GIT_CONSTANTS.DEFAULT_MAX_COMMITS <= 10000);
        });

        test('should have valid max buffer size', () => {
            // Buffer should be at least 1MB
            assert.ok(GIT_CONSTANTS.MAX_BUFFER_SIZE > 1024 * 1024);
        });

        test('should have valid short hash length', () => {
            assert.ok(GIT_CONSTANTS.SHORT_HASH_LENGTH > 0);
            assert.ok(GIT_CONSTANTS.SHORT_HASH_LENGTH <= 40); // Full SHA-1 is 40 chars
        });
    });

    suite('UI_CONSTANTS', () => {
        test('should have reasonable author max length', () => {
            assert.ok(UI_CONSTANTS.AUTHOR_MAX_LENGTH > 5);
            assert.ok(UI_CONSTANTS.AUTHOR_MAX_LENGTH <= 50);
        });

        test('should have valid date format', () => {
            assert.ok(UI_CONSTANTS.DEFAULT_DATE_FORMAT.includes('DD'));
            assert.ok(UI_CONSTANTS.DEFAULT_DATE_FORMAT.includes('MM'));
            assert.ok(UI_CONSTANTS.DEFAULT_DATE_FORMAT.includes('YYYY'));
        });

        test('should have valid debounce delay', () => {
            assert.ok(UI_CONSTANTS.DEBOUNCE_MS >= 100);
            assert.ok(UI_CONSTANTS.DEBOUNCE_MS <= 2000);
        });
    });

    suite('GRAPH_CONSTANTS', () => {
        test('should have valid lane width', () => {
            assert.ok(GRAPH_CONSTANTS.LANE_WIDTH > 0);
            assert.ok(GRAPH_CONSTANTS.LANE_WIDTH <= 50);
        });

        test('should have valid row height', () => {
            assert.ok(GRAPH_CONSTANTS.ROW_HEIGHT > 0);
            assert.ok(GRAPH_CONSTANTS.ROW_HEIGHT <= 100);
        });

        test('should have valid dot radius', () => {
            assert.ok(GRAPH_CONSTANTS.DOT_RADIUS > 0);
            assert.ok(GRAPH_CONSTANTS.DOT_RADIUS < GRAPH_CONSTANTS.LANE_WIDTH);
        });

        test('should have multiple graph colors', () => {
            assert.ok(Array.isArray(GRAPH_CONSTANTS.COLORS));
            assert.ok(GRAPH_CONSTANTS.COLORS.length >= 4);
        });

        test('should have valid hex color format for graph colors', () => {
            for (const color of GRAPH_CONSTANTS.COLORS) {
                assert.match(color, /^#[0-9A-Fa-f]{6}$/);
            }
        });
    });

    suite('COLORS', () => {
        test('should have valid hex color format for branch colors', () => {
            assert.match(COLORS.CURRENT_BRANCH, /^#[0-9A-Fa-f]{6}$/);
            assert.match(COLORS.LOCAL_BRANCH, /^#[0-9A-Fa-f]{6}$/);
            assert.match(COLORS.REMOTE_BRANCH, /^#[0-9A-Fa-f]{6}$/);
        });

        test('should have valid hex color format for tag', () => {
            assert.match(COLORS.TAG, /^#[0-9A-Fa-f]{6}$/);
        });

        test('should have valid hex color format for merge commit', () => {
            assert.match(COLORS.MERGE_COMMIT, /^#[0-9A-Fa-f]{6}$/);
        });
    });

    suite('Error Handling Utilities', () => {
        test('isGitExecError should identify git exec errors', () => {
            const gitError = { stderr: 'fatal: not a git repository', stdout: '', code: 128 };
            assert.strictEqual(isGitExecError(gitError), true);
        });

        test('isGitExecError should reject non-git errors', () => {
            const regularError = new Error('Something went wrong');
            assert.strictEqual(isGitExecError(regularError), false);
        });

        test('isGitExecError should reject objects without stderr', () => {
            const randomObject = { message: 'error' };
            assert.strictEqual(isGitExecError(randomObject), false);
        });

        test('getErrorMessage should extract message from Error', () => {
            const error = new Error('Test error message');
            assert.strictEqual(getErrorMessage(error), 'Test error message');
        });

        test('getErrorMessage should extract stderr from git exec error', () => {
            const gitError = { stderr: 'fatal: not a git repository', stdout: '', code: 128 };
            assert.strictEqual(getErrorMessage(gitError), 'fatal: not a git repository');
        });

        test('getErrorMessage should handle string errors', () => {
            assert.strictEqual(getErrorMessage('Simple string error'), 'Simple string error');
        });

        test('getErrorMessage should handle empty stderr', () => {
            const gitError = { stderr: '', stdout: '', code: 1 };
            assert.strictEqual(getErrorMessage(gitError), 'Unknown git error');
        });
    });
});
