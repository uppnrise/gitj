import { GitCommit, GitFileChange } from '../services/gitService';

/**
 * Formats a Date object according to the specified format string
 * @param date - The date to format
 * @param format - Format string (DD.MM.YYYY, YYYY-MM-DD, etc.)
 */
export function formatDate(date: Date, format: string): string {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear().toString();

    return format
        .replace('DD', day)
        .replace('MM', month)
        .replace('YYYY', year);
}

/**
 * Formats a date as a relative time string (e.g., "5 minutes ago")
 * @param date - The date to format
 */
export function formatRelativeDate(date: Date): string {
    const now = new Date();
    const diff = now.getTime() - date.getTime();

    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) {
        return 'Just now';
    }
    if (minutes < 60) {
        return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
    }
    if (hours < 24) {
        return `${hours} hour${hours === 1 ? '' : 's'} ago`;
    }
    if (days < 7) {
        return `${days} day${days === 1 ? '' : 's'} ago`;
    }

    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * Truncates a string to the specified length, adding ellipsis if needed
 * @param str - The string to truncate
 * @param maxLength - Maximum length
 * @param pad - Whether to pad shorter strings to maxLength
 */
export function truncateString(str: string, maxLength: number, pad = false): string {
    if (str.length <= maxLength) {
        return pad ? str.padEnd(maxLength) : str;
    }
    return str.substring(0, maxLength - 1) + '…';
}

/**
 * Shortens a commit hash to the standard display length
 * @param hash - Full commit hash
 * @param length - Desired length (default 8)
 */
export function shortHash(hash: string, length = 8): string {
    return hash.substring(0, length);
}

/**
 * Formats commit details for display in a document
 * @param details - Commit details including commit info, files, and diff
 */
export function formatCommitDetails(details: {
    commit: GitCommit;
    files: GitFileChange[];
    diff: string;
}): string {
    const { commit, files, diff } = details;
    const separator = '─'.repeat(60);

    const lines = [
        `Commit: ${commit.hash}`,
        `Author: ${commit.author} <${commit.authorEmail}>`,
        `Date: ${commit.date.toLocaleString()}`,
        '',
        commit.message,
        '',
        separator,
        '',
        `Changed files (${files.length}):`,
        ...files.map(file => `  ${file.path} (+${file.additions} -${file.deletions})`),
        '',
        separator,
        '',
        diff
    ];

    return lines.join('\n');
}

/**
 * Parses tracking info string to extract ahead/behind counts
 * @param track - Tracking info string from git branch -vv
 */
export function parseTrackingInfo(track: string): { ahead: number; behind: number } {
    let ahead = 0;
    let behind = 0;

    if (track) {
        const aheadMatch = track.match(/ahead (\d+)/);
        const behindMatch = track.match(/behind (\d+)/);
        if (aheadMatch) {
            ahead = parseInt(aheadMatch[1], 10);
        }
        if (behindMatch) {
            behind = parseInt(behindMatch[1], 10);
        }
    }

    return { ahead, behind };
}
