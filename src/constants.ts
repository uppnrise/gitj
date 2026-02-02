/**
 * Shared constants for the GitJ extension
 */

// Git-related constants
export const GIT_CONSTANTS = {
    DEFAULT_MAX_COMMITS: 1000,
    SHORT_HASH_LENGTH: 8,
    MAX_BUFFER_SIZE: 50 * 1024 * 1024, // 50MB
} as const;

// UI-related constants
export const UI_CONSTANTS = {
    AUTHOR_MAX_LENGTH: 20,
    DEBOUNCE_MS: 300,
    DEFAULT_DATE_FORMAT: 'DD.MM.YYYY',
} as const;

// Graph visualization constants
export const GRAPH_CONSTANTS = {
    LANE_WIDTH: 14,
    ROW_HEIGHT: 22,
    DOT_RADIUS: 4,
    COLORS: ['#4CAF50', '#2196F3', '#9C27B0', '#FF9800', '#E91E63', '#00BCD4', '#8BC34A', '#FF5722'],
} as const;

// Color constants (matching JetBrains)
export const COLORS = {
    CURRENT_BRANCH: '#4CAF50',
    LOCAL_BRANCH: '#2196F3',
    REMOTE_BRANCH: '#9C27B0',
    TAG: '#FF9800',
    MERGE_COMMIT: '#E91E63',
} as const;

/**
 * Git error with stderr information
 */
export interface GitExecError {
    stderr: string;
    stdout: string;
    code: number;
}

/**
 * Type guard to check if an error is a Git execution error
 */
export function isGitExecError(error: Error | GitExecError | object): error is GitExecError {
    return (
        typeof error === 'object' &&
        error !== null &&
        'stderr' in error &&
        typeof (error as GitExecError).stderr === 'string'
    );
}

/**
 * Extracts a user-friendly error message from any error type
 */
export function getErrorMessage(error: Error | GitExecError | object | string): string {
    if (typeof error === 'string') {
        return error;
    }
    if (error instanceof Error) {
        return error.message;
    }
    if (isGitExecError(error)) {
        return error.stderr.trim() || 'Unknown git error';
    }
    return String(error);
}


