import * as assert from 'assert';
import { 
    buildBranchHierarchy, 
    BranchFolderItem, 
    BranchItem,
    BranchCategoryItem 
} from '../features/branches/branchTreeProvider';
import { GitBranch } from '../services/gitService';

suite('Branch Tree Provider Test Suite', () => {

    suite('buildBranchHierarchy', () => {
        test('should return flat list for branches without slashes', () => {
            const branches: GitBranch[] = [
                { name: 'main', isRemote: false, isCurrent: true },
                { name: 'develop', isRemote: false, isCurrent: false }
            ];

            const result = buildBranchHierarchy(branches, false);

            assert.strictEqual(result.length, 2);
            assert.ok(result[0] instanceof BranchItem);
            assert.ok(result[1] instanceof BranchItem);
        });

        test('should group branches with common prefix into folders', () => {
            const branches: GitBranch[] = [
                { name: 'feature/login', isRemote: false, isCurrent: false },
                { name: 'feature/signup', isRemote: false, isCurrent: false },
                { name: 'main', isRemote: false, isCurrent: true }
            ];

            const result = buildBranchHierarchy(branches, false);

            // Should have: feature (folder), main (branch)
            assert.strictEqual(result.length, 2);
            
            const featureFolder = result.find(item => 
                item instanceof BranchFolderItem && item.folderName === 'feature'
            ) as BranchFolderItem;
            assert.ok(featureFolder, 'Should have feature folder');
            assert.strictEqual(featureFolder.children.length, 2);
        });

        test('should handle nested folder structures', () => {
            const branches: GitBranch[] = [
                { name: 'feature/auth/login', isRemote: false, isCurrent: false },
                { name: 'feature/auth/logout', isRemote: false, isCurrent: false },
                { name: 'feature/ui/button', isRemote: false, isCurrent: false }
            ];

            const result = buildBranchHierarchy(branches, false);

            const featureFolder = result[0] as BranchFolderItem;
            assert.ok(featureFolder instanceof BranchFolderItem);
            assert.strictEqual(featureFolder.folderName, 'feature');
            
            // Should have auth and ui subfolders
            assert.strictEqual(featureFolder.children.length, 2);
            
            const authFolder = featureFolder.children.find(c => 
                c instanceof BranchFolderItem && c.folderName === 'auth'
            ) as BranchFolderItem;
            assert.ok(authFolder, 'Should have auth subfolder');
            assert.strictEqual(authFolder.children.length, 2);
        });

        test('should strip remote prefix for remote branches', () => {
            const branches: GitBranch[] = [
                { name: 'origin/feature/test', isRemote: true, isCurrent: false },
                { name: 'origin/main', isRemote: true, isCurrent: false }
            ];

            const result = buildBranchHierarchy(branches, true);

            // Should have: feature (folder), main (branch)
            assert.strictEqual(result.length, 2);
        });

        test('should handle empty branch list', () => {
            const result = buildBranchHierarchy([], false);
            assert.strictEqual(result.length, 0);
        });

        test('should sort branches alphabetically', () => {
            const branches: GitBranch[] = [
                { name: 'zebra', isRemote: false, isCurrent: false },
                { name: 'alpha', isRemote: false, isCurrent: false },
                { name: 'beta', isRemote: false, isCurrent: false }
            ];

            const result = buildBranchHierarchy(branches, false);

            const names = result.map(r => (r as BranchItem).displayName);
            assert.deepStrictEqual(names, ['alpha', 'beta', 'zebra']);
        });
    });

    suite('BranchFolderItem', () => {
        test('should have correct properties', () => {
            const folder = new BranchFolderItem('feature', 'feature', false);
            
            assert.strictEqual(folder.folderName, 'feature');
            assert.strictEqual(folder.fullPath, 'feature');
            assert.strictEqual(folder.isRemote, false);
            assert.strictEqual(folder.contextValue, 'branchFolder');
        });

        test('should add children correctly', () => {
            const folder = new BranchFolderItem('feature', 'feature', false);
            const branch: GitBranch = { name: 'feature/test', isRemote: false, isCurrent: false };
            const branchItem = new BranchItem(branch, 'test');
            
            folder.addChild(branchItem);
            
            assert.strictEqual(folder.children.length, 1);
            assert.ok(folder.children[0] instanceof BranchItem);
        });

        test('should count branches including nested folders', () => {
            const folder = new BranchFolderItem('feature', 'feature', false);
            const subFolder = new BranchFolderItem('auth', 'feature/auth', false);
            
            const branch1: GitBranch = { name: 'feature/auth/login', isRemote: false, isCurrent: false };
            const branch2: GitBranch = { name: 'feature/auth/logout', isRemote: false, isCurrent: false };
            
            subFolder.addChild(new BranchItem(branch1, 'login'));
            subFolder.addChild(new BranchItem(branch2, 'logout'));
            folder.addChild(subFolder);
            
            folder.updateDescription();
            
            assert.strictEqual(folder.description, '2');
        });
    });

    suite('BranchItem', () => {
        test('should display correct icon for current branch', () => {
            const branch: GitBranch = { name: 'main', isRemote: false, isCurrent: true };
            const item = new BranchItem(branch, 'main');
            
            assert.strictEqual(item.contextValue, 'localBranch');
            assert.ok(typeof item.description === 'string' && item.description.includes('current'));
        });

        test('should display correct icon for remote branch', () => {
            const branch: GitBranch = { name: 'origin/main', isRemote: true, isCurrent: false };
            const item = new BranchItem(branch, 'main');
            
            assert.strictEqual(item.contextValue, 'remoteBranch');
        });

        test('should show ahead/behind info', () => {
            const branch: GitBranch = { 
                name: 'feature', 
                isRemote: false, 
                isCurrent: false,
                ahead: 3,
                behind: 2
            };
            const item = new BranchItem(branch, 'feature');
            
            assert.ok(typeof item.description === 'string' && item.description.includes('↑3'));
            assert.ok(typeof item.description === 'string' && item.description.includes('↓2'));
        });

        test('should have command to show branch log', () => {
            const branch: GitBranch = { name: 'main', isRemote: false, isCurrent: false };
            const item = new BranchItem(branch, 'main');
            
            assert.ok(item.command);
            assert.strictEqual(item.command.command, 'gitj.showBranchLog');
        });
    });

    suite('BranchCategoryItem', () => {
        test('should have correct icon for local category', () => {
            const category = new BranchCategoryItem('Local', 'local');
            assert.strictEqual(category.contextValue, 'branchCategory');
        });

        test('should have correct icon for remote category', () => {
            const category = new BranchCategoryItem('Remote', 'remote');
            assert.strictEqual(category.contextValue, 'branchCategory');
        });

        test('should update description with branch count', () => {
            const category = new BranchCategoryItem('Local', 'local');
            const branch: GitBranch = { name: 'main', isRemote: false, isCurrent: true };
            
            category.setChildren([new BranchItem(branch, 'main')]);
            
            assert.strictEqual(category.description, '1');
        });
    });
});


