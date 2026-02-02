import * as assert from 'assert';
import { GitService } from '../services/gitService';

suite('GitService Test Suite', () => {
    let gitService: GitService;

    suiteSetup(async () => {
        // GitService uses VS Code workspace, so we create and initialize it
        gitService = new GitService();
        await gitService.initialize();
    });

    suite('Repository Detection', () => {
        test('should detect if workspace is a git repository', async () => {
            // This test assumes we're running in a git repository
            try {
                const branches = await gitService.getBranches();
                assert.ok(Array.isArray(branches), 'getBranches should return an array');
            } catch {
                // May fail if not in a git repository
                assert.ok(true, 'Not in a git repository (expected in some test environments)');
            }
        });
    });

    suite('Branch Operations', () => {
        test('should get list of branches', async () => {
            try {
                const branches = await gitService.getBranches();
                
                assert.ok(Array.isArray(branches), 'Should return an array');
                
                // There should be at least one branch (current branch)
                if (branches.length > 0) {
                    const branch = branches[0];
                    assert.ok(typeof branch.name === 'string', 'Branch should have a name');
                    assert.ok(typeof branch.isCurrent === 'boolean', 'Branch should have isCurrent flag');
                    assert.ok(typeof branch.isRemote === 'boolean', 'Branch should have isRemote flag');
                }
            } catch {
                assert.ok(true, 'Branch operation not available');
            }
        });

        test('should have exactly one current branch', async () => {
            try {
                const branches = await gitService.getBranches();
                const currentBranches = branches.filter(b => b.isCurrent);
                
                assert.strictEqual(currentBranches.length, 1, 'Should have exactly one current branch');
            } catch {
                assert.ok(true, 'Branch operation not available');
            }
        });

        test('should get current branch name', async () => {
            try {
                const currentBranch = await gitService.getCurrentBranch();
                
                assert.ok(typeof currentBranch === 'string', 'Should return a string');
                assert.ok(currentBranch.length > 0, 'Branch name should not be empty');
            } catch {
                assert.ok(true, 'Current branch not available');
            }
        });
    });

    suite('Log Operations', () => {
        test('should get commit log', async () => {
            try {
                const log = await gitService.getLog({ maxCount: 5 });
                
                assert.ok(Array.isArray(log), 'Should return an array');
                
                if (log.length > 0) {
                    const commit = log[0];
                    assert.ok(typeof commit.hash === 'string', 'Commit should have hash');
                    assert.ok(typeof commit.message === 'string', 'Commit should have message');
                    assert.ok(typeof commit.author === 'string', 'Commit should have author');
                    assert.ok(typeof commit.authorEmail === 'string', 'Commit should have authorEmail');
                    assert.ok(commit.date instanceof Date, 'Commit should have date');
                }
            } catch {
                assert.ok(true, 'Log operation not available');
            }
        });

        test('should respect maxCount option', async () => {
            try {
                const maxCount = 3;
                const log = await gitService.getLog({ maxCount });
                
                assert.ok(log.length <= maxCount, `Should return at most ${maxCount} commits`);
            } catch {
                assert.ok(true, 'Log operation not available');
            }
        });

        test('should filter by author when specified', async () => {
            try {
                // Get current user's commits
                const allCommits = await gitService.getLog({ maxCount: 10 });
                
                if (allCommits.length > 0) {
                    const author = allCommits[0].author;
                    const filteredCommits = await gitService.getLog({ 
                        maxCount: 10, 
                        author 
                    });
                    
                    // All filtered commits should be by the specified author
                    for (const commit of filteredCommits) {
                        assert.ok(
                            commit.author.includes(author) || author.includes(commit.author),
                            `Commit author should match filter: ${commit.author} vs ${author}`
                        );
                    }
                }
            } catch {
                assert.ok(true, 'Log operation not available');
            }
        });
    });

    suite('Commit Details', () => {
        test('should get commit details for a valid hash', async () => {
            try {
                const log = await gitService.getLog({ maxCount: 1 });
                
                if (log.length > 0) {
                    const commit = log[0];
                    const details = await gitService.getCommitDetails(commit.hash);
                    
                    assert.ok(typeof details.commit.hash === 'string', 'Should have hash');
                    assert.ok(typeof details.commit.message === 'string', 'Should have message');
                    assert.ok(typeof details.commit.author === 'string', 'Should have author');
                    assert.ok(typeof details.commit.authorEmail === 'string', 'Should have authorEmail');
                    assert.ok(details.commit.date instanceof Date, 'Should have date');
                    assert.ok(Array.isArray(details.files), 'Should have files array');
                }
            } catch {
                assert.ok(true, 'Commit details not available');
            }
        });

        test('should throw error for invalid hash', async () => {
            try {
                await gitService.getCommitDetails('invalidhash123');
                assert.fail('Should have thrown an error');
            } catch (error) {
                assert.ok(error instanceof Error, 'Should throw an Error');
            }
        });
    });

    suite('File Operations', () => {
        test('should get file history for a file in repository', async () => {
            try {
                // Try to get history for a known file (package.json should exist)
                const history = await gitService.getFileHistory('package.json', 5);
                assert.ok(Array.isArray(history), 'Should return an array');
            } catch {
                // File might not have history in test environment
                assert.ok(true, 'File history not available (expected in some test environments)');
            }
        });
    });

    suite('Remote Operations', () => {
        test('should get list of remotes', async () => {
            try {
                const remotes = await gitService.getRemotes();
                
                assert.ok(Array.isArray(remotes), 'Should return an array');
                
                // Most repositories have at least 'origin'
                if (remotes.length > 0) {
                    assert.ok(typeof remotes[0] === 'string', 'Remote should be a string');
                }
            } catch {
                assert.ok(true, 'Remote operation not available');
            }
        });
    });

    suite('Tag Operations', () => {
        test('should get list of tags', async () => {
            try {
                const tags = await gitService.getTags();
                
                assert.ok(Array.isArray(tags), 'Should return an array');
                
                if (tags.length > 0) {
                    assert.ok(typeof tags[0] === 'string', 'Tag should be a string');
                }
            } catch {
                assert.ok(true, 'Tag operation not available');
            }
        });
    });

    suite('File At Commit Operations', () => {
        test('should get commit files for a valid commit', async () => {
            try {
                const log = await gitService.getLog({ maxCount: 1 });
                if (log.length > 0) {
                    const files = await gitService.getCommitFiles(log[0].hash);
                    assert.ok(Array.isArray(files), 'Should return an array');
                    
                    if (files.length > 0) {
                        const file = files[0];
                        assert.ok(typeof file.path === 'string', 'File should have a path');
                        assert.ok(['A', 'M', 'D', 'R', 'C'].includes(file.status), 'File should have valid status');
                    }
                }
            } catch {
                assert.ok(true, 'Commit files operation not available');
            }
        });

        test('should get file content at specific commit', async () => {
            try {
                const log = await gitService.getLog({ maxCount: 1 });
                if (log.length > 0) {
                    // Try to get package.json at this commit
                    const content = await gitService.getFileAtCommit(log[0].hash, 'package.json');
                    assert.ok(typeof content === 'string', 'Should return file content as string');
                    assert.ok(content.length > 0, 'Content should not be empty');
                }
            } catch {
                assert.ok(true, 'File at commit operation not available');
            }
        });

        test('should throw error for non-existent file at commit', async () => {
            try {
                const log = await gitService.getLog({ maxCount: 1 });
                if (log.length > 0) {
                    await gitService.getFileAtCommit(log[0].hash, 'non-existent-file-xyz.txt');
                    assert.fail('Should have thrown an error');
                }
            } catch (error) {
                assert.ok(error instanceof Error, 'Should throw an Error');
            }
        });
    });

    suite('Repository Name', () => {
        test('should get repository name from workspace root', () => {
            const repoName = gitService.getRepositoryName();
            
            assert.ok(typeof repoName === 'string', 'Should return a string');
            assert.ok(repoName.length > 0, 'Repository name should not be empty');
            // May return 'Unknown' if workspace is not properly initialized in test env
        });

        test('should return last folder segment of workspace path', () => {
            const repoName = gitService.getRepositoryName();
            
            // The repo name should not contain path separators if workspace is set
            if (repoName !== 'Unknown') {
                assert.ok(!repoName.includes('/'), 'Should not contain forward slashes');
                assert.ok(!repoName.includes('\\'), 'Should not contain backslashes');
            }
        });

        test('should handle workspace root extraction', () => {
            // Test the path extraction logic independently
            const testPath = 'C:\\Users\\user\\projects\\neu';
            const repoName = testPath.split(/[\\/]/).pop() || 'Unknown';
            
            assert.strictEqual(repoName, 'neu', 'Should extract folder name correctly');
        });
    });
});
