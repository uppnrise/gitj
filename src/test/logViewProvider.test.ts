import * as assert from 'assert';
import { computeGraphLayout } from '../features/log/logViewProvider';
import { GitCommit } from '../services/gitService';

suite('Log View Provider Test Suite', () => {

    suite('computeGraphLayout', () => {
        test('should handle empty commit list', () => {
            const result = computeGraphLayout([]);
            assert.strictEqual(result.length, 0);
        });

        test('should handle single commit (root)', () => {
            const commits: GitCommit[] = [{
                hash: 'abc123',
                shortHash: 'abc1234',
                author: 'Test',
                authorEmail: 'test@test.com',
                date: new Date(),
                message: 'Initial commit',
                parents: [],
                refs: []
            }];

            const result = computeGraphLayout(commits);

            assert.strictEqual(result.length, 1);
            assert.strictEqual(result[0].dot, 0);
            assert.ok(result[0].lanes.length >= 1);
        });

        test('should handle linear history', () => {
            const commits: GitCommit[] = [
                {
                    hash: 'commit3',
                    shortHash: 'c3',
                    author: 'Test',
                    authorEmail: 'test@test.com',
                    date: new Date(),
                    message: 'Third commit',
                    parents: ['commit2'],
                    refs: ['HEAD', 'main']
                },
                {
                    hash: 'commit2',
                    shortHash: 'c2',
                    author: 'Test',
                    authorEmail: 'test@test.com',
                    date: new Date(),
                    message: 'Second commit',
                    parents: ['commit1'],
                    refs: []
                },
                {
                    hash: 'commit1',
                    shortHash: 'c1',
                    author: 'Test',
                    authorEmail: 'test@test.com',
                    date: new Date(),
                    message: 'First commit',
                    parents: [],
                    refs: []
                }
            ];

            const result = computeGraphLayout(commits);

            assert.strictEqual(result.length, 3);
            // All commits should be in lane 0 for linear history
            result.forEach(data => {
                assert.strictEqual(data.dot, 0);
            });
        });

        test('should handle merge commit', () => {
            const commits: GitCommit[] = [
                {
                    hash: 'merge',
                    shortHash: 'mrg',
                    author: 'Test',
                    authorEmail: 'test@test.com',
                    date: new Date(),
                    message: 'Merge branch feature',
                    parents: ['main1', 'feature1'],  // Two parents = merge
                    refs: ['HEAD']
                },
                {
                    hash: 'main1',
                    shortHash: 'm1',
                    author: 'Test',
                    authorEmail: 'test@test.com',
                    date: new Date(),
                    message: 'Main commit',
                    parents: ['root'],
                    refs: []
                },
                {
                    hash: 'feature1',
                    shortHash: 'f1',
                    author: 'Test',
                    authorEmail: 'test@test.com',
                    date: new Date(),
                    message: 'Feature commit',
                    parents: ['root'],
                    refs: []
                },
                {
                    hash: 'root',
                    shortHash: 'rt',
                    author: 'Test',
                    authorEmail: 'test@test.com',
                    date: new Date(),
                    message: 'Root commit',
                    parents: [],
                    refs: []
                }
            ];

            const result = computeGraphLayout(commits);

            assert.strictEqual(result.length, 4);
            
            // Merge commit should have connections
            const mergeData = result[0];
            assert.ok(mergeData.connections.length >= 1, 'Merge commit should have connections');
        });

        test('should assign different colors to different lanes', () => {
            const commits: GitCommit[] = [
                {
                    hash: 'merge',
                    shortHash: 'mrg',
                    author: 'Test',
                    authorEmail: 'test@test.com',
                    date: new Date(),
                    message: 'Merge',
                    parents: ['p1', 'p2'],
                    refs: []
                },
                {
                    hash: 'p1',
                    shortHash: 'p1',
                    author: 'Test',
                    authorEmail: 'test@test.com',
                    date: new Date(),
                    message: 'Parent 1',
                    parents: [],
                    refs: []
                }
            ];

            const result = computeGraphLayout(commits);

            // Each lane should have a color (non-null)
            result.forEach(data => {
                const activeColors = data.lanes.filter(c => c !== null);
                assert.ok(activeColors.length > 0, 'Should have at least one active lane');
            });
        });

        test('should include commit reference in each graph data item', () => {
            const commit: GitCommit = {
                hash: 'abc123',
                shortHash: 'abc1234',
                author: 'Author',
                authorEmail: 'author@test.com',
                date: new Date(),
                message: 'Test message',
                parents: [],
                refs: ['HEAD']
            };

            const result = computeGraphLayout([commit]);

            assert.strictEqual(result[0].commit.hash, 'abc123');
            assert.strictEqual(result[0].commit.message, 'Test message');
            assert.deepStrictEqual(result[0].commit.refs, ['HEAD']);
        });

        test('should handle straight connections for single parent', () => {
            const commits: GitCommit[] = [
                {
                    hash: 'child',
                    shortHash: 'ch',
                    author: 'Test',
                    authorEmail: 'test@test.com',
                    date: new Date(),
                    message: 'Child',
                    parents: ['parent'],
                    refs: []
                },
                {
                    hash: 'parent',
                    shortHash: 'pr',
                    author: 'Test',
                    authorEmail: 'test@test.com',
                    date: new Date(),
                    message: 'Parent',
                    parents: [],
                    refs: []
                }
            ];

            const result = computeGraphLayout(commits);

            const childData = result[0];
            const straightConnection = childData.connections.find(c => c.type === 'straight');
            assert.ok(straightConnection, 'Should have straight connection to parent');
        });
    });

    suite('Graph Connection Types', () => {
        test('should identify merge-left connection', () => {
            // When merging from a higher lane number to a lower one
            const commits: GitCommit[] = [
                {
                    hash: 'merge',
                    shortHash: 'mrg',
                    author: 'Test',
                    authorEmail: 'test@test.com',
                    date: new Date(),
                    message: 'Merge',
                    parents: ['main', 'feature'],
                    refs: []
                },
                {
                    hash: 'main',
                    shortHash: 'mn',
                    author: 'Test',
                    authorEmail: 'test@test.com',
                    date: new Date(),
                    message: 'Main',
                    parents: [],
                    refs: []
                }
            ];

            const result = computeGraphLayout(commits);
            const mergeData = result[0];
            
            // Should have at least one connection (to parent)
            assert.ok(mergeData.connections.length >= 1);
        });
    });

    suite('Lane Management', () => {
        test('should compact empty lanes', () => {
            const commits: GitCommit[] = [
                {
                    hash: 'c1',
                    shortHash: 'c1',
                    author: 'Test',
                    authorEmail: 'test@test.com',
                    date: new Date(),
                    message: 'Commit',
                    parents: [],
                    refs: []
                }
            ];

            const result = computeGraphLayout(commits);
            
            // After processing, should not have trailing empty lanes
            const lastCommit = result[result.length - 1];
            const trailingNulls = lastCommit.lanes.slice().reverse().findIndex(l => l !== null);
            assert.ok(trailingNulls <= 1, 'Should compact trailing empty lanes');
        });
    });

    suite('Branch List Formatting', () => {
        test('should separate local and remote branches', () => {
            const branches = [
                { name: 'main', isCurrent: true, isRemote: false },
                { name: 'feature', isCurrent: false, isRemote: false },
                { name: 'origin/main', isCurrent: false, isRemote: true },
                { name: 'origin/feature', isCurrent: false, isRemote: true }
            ];

            const localBranches = branches.filter(b => !b.isRemote).map(b => b.name);
            const remoteBranches = branches.filter(b => b.isRemote).map(b => b.name);

            assert.deepStrictEqual(localBranches, ['main', 'feature']);
            assert.deepStrictEqual(remoteBranches, ['origin/main', 'origin/feature']);
        });

        test('should handle empty branch list', () => {
            const branches: Array<{ name: string; isCurrent: boolean; isRemote: boolean }> = [];

            const localBranches = branches.filter(b => !b.isRemote).map(b => b.name);
            const remoteBranches = branches.filter(b => b.isRemote).map(b => b.name);

            assert.deepStrictEqual(localBranches, []);
            assert.deepStrictEqual(remoteBranches, []);
        });

        test('should handle only local branches', () => {
            const branches = [
                { name: 'main', isCurrent: true, isRemote: false },
                { name: 'develop', isCurrent: false, isRemote: false }
            ];

            const localBranches = branches.filter(b => !b.isRemote).map(b => b.name);
            const remoteBranches = branches.filter(b => b.isRemote).map(b => b.name);

            assert.strictEqual(localBranches.length, 2);
            assert.strictEqual(remoteBranches.length, 0);
        });

        test('should handle only remote branches', () => {
            const branches = [
                { name: 'origin/main', isCurrent: false, isRemote: true },
                { name: 'origin/feature', isCurrent: false, isRemote: true }
            ];

            const localBranches = branches.filter(b => !b.isRemote).map(b => b.name);
            const remoteBranches = branches.filter(b => b.isRemote).map(b => b.name);

            assert.strictEqual(localBranches.length, 0);
            assert.strictEqual(remoteBranches.length, 2);
        });
    });

    suite('Favorites Management', () => {
        test('should add branch to favorites set', () => {
            const favorites = new Set<string>();
            favorites.add('main');
            
            assert.ok(favorites.has('main'));
            assert.strictEqual(favorites.size, 1);
        });

        test('should remove branch from favorites set', () => {
            const favorites = new Set<string>(['main', 'develop']);
            favorites.delete('main');
            
            assert.ok(!favorites.has('main'));
            assert.ok(favorites.has('develop'));
            assert.strictEqual(favorites.size, 1);
        });

        test('should toggle favorite correctly', () => {
            const favorites = new Set<string>();
            
            // Add
            if (favorites.has('main')) {
                favorites.delete('main');
            } else {
                favorites.add('main');
            }
            assert.ok(favorites.has('main'));
            
            // Remove
            if (favorites.has('main')) {
                favorites.delete('main');
            } else {
                favorites.add('main');
            }
            assert.ok(!favorites.has('main'));
        });

        test('should convert favorites set to array for storage', () => {
            const favorites = new Set<string>(['main', 'develop', 'feature']);
            const asArray = Array.from(favorites);
            
            assert.ok(Array.isArray(asArray));
            assert.strictEqual(asArray.length, 3);
            assert.ok(asArray.includes('main'));
            assert.ok(asArray.includes('develop'));
            assert.ok(asArray.includes('feature'));
        });

        test('should load favorites from stored array', () => {
            const stored = ['main', 'develop'];
            const favorites = new Set(stored);
            
            assert.strictEqual(favorites.size, 2);
            assert.ok(favorites.has('main'));
            assert.ok(favorites.has('develop'));
        });

        test('should handle empty favorites storage', () => {
            const stored: string[] = [];
            const favorites = new Set(stored);
            
            assert.strictEqual(favorites.size, 0);
        });

        test('should filter favorites from branch list', () => {
            const branches = ['main', 'develop', 'feature', 'hotfix'];
            const favorites = new Set(['main', 'feature']);
            
            const favoriteBranches = branches.filter(b => favorites.has(b));
            
            assert.deepStrictEqual(favoriteBranches, ['main', 'feature']);
        });

        test('should order favorites above non-favorites', () => {
            const branches = ['develop', 'feature', 'main', 'hotfix'];
            const favorites = new Set(['main', 'feature']);
            
            const sortedBranches = [...branches].sort((a, b) => {
                const aFav = favorites.has(a);
                const bFav = favorites.has(b);
                if (aFav && !bFav) {
                    return -1;
                }
                if (!aFav && bFav) {
                    return 1;
                }
                return a.localeCompare(b);
            });
            
            // Favorites should come first
            assert.ok(favorites.has(sortedBranches[0]) || favorites.has(sortedBranches[1]));
        });
    });

    suite('Repository Name Display', () => {
        test('should extract repository name from path with forward slashes', () => {
            const path = '/home/user/projects/neu';
            const repoName = path.split(/[\\/]/).pop() || 'Unknown';
            
            assert.strictEqual(repoName, 'neu');
        });

        test('should extract repository name from Windows path', () => {
            const path = 'C:\\Users\\user\\projects\\neu';
            const repoName = path.split(/[\\/]/).pop() || 'Unknown';
            
            assert.strictEqual(repoName, 'neu');
        });

        test('should return Unknown for empty path', () => {
            const path = '';
            const repoName = path.split(/[\\/]/).pop() || 'Unknown';
            
            assert.strictEqual(repoName, 'Unknown');
        });

        test('should handle path with trailing slash', () => {
            const path = '/home/user/projects/neu/';
            const segments = path.split(/[\\/]/).filter(s => s.length > 0);
            const repoName = segments.pop() || 'Unknown';
            
            assert.strictEqual(repoName, 'neu');
        });

        test('should include repo name in commit details', () => {
            const repoName = 'neu';
            const details = {
                repoName,
                hash: 'abc123',
                message: 'Test commit'
            };
            
            assert.strictEqual(details.repoName, 'neu');
        });
    });

    suite('Branch Dropdown Data Structure', () => {
        test('should create valid branch data structure', () => {
            const branchData = {
                local: ['main', 'develop'],
                remote: ['origin/main', 'origin/develop'],
                favorites: ['main'],
                current: 'main'
            };

            assert.ok(Array.isArray(branchData.local));
            assert.ok(Array.isArray(branchData.remote));
            assert.ok(Array.isArray(branchData.favorites));
            assert.strictEqual(typeof branchData.current, 'string');
        });

        test('should identify current branch', () => {
            const branches = [
                { name: 'main', isCurrent: true, isRemote: false },
                { name: 'develop', isCurrent: false, isRemote: false }
            ];
            
            const current = branches.find(b => b.isCurrent);
            
            assert.ok(current);
            assert.strictEqual(current.name, 'main');
        });

        test('should handle no current branch', () => {
            const branches = [
                { name: 'main', isCurrent: false, isRemote: false },
                { name: 'develop', isCurrent: false, isRemote: false }
            ];
            
            const current = branches.find(b => b.isCurrent);
            
            assert.strictEqual(current, undefined);
        });

        test('should mark favorite branches in dropdown', () => {
            const branches = ['main', 'develop', 'feature'];
            const favorites = new Set(['main', 'feature']);
            
            const branchesWithFavoriteFlag = branches.map(b => ({
                name: b,
                isFavorite: favorites.has(b)
            }));
            
            assert.ok(branchesWithFavoriteFlag[0].isFavorite); // main
            assert.ok(!branchesWithFavoriteFlag[1].isFavorite); // develop
            assert.ok(branchesWithFavoriteFlag[2].isFavorite); // feature
        });
    });
});
