import * as vscode from 'vscode';
import { GitService } from './services/gitService';
import { BlameController } from './features/blame/blameController';
import { BranchTreeProvider } from './features/branches/branchTreeProvider';
import { LogViewProvider } from './features/log/logViewProvider';
import { FileHistoryProvider } from './features/history/fileHistoryProvider';
import { registerCommands } from './commands';

let gitService: GitService;
let blameController: BlameController;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
    // Extension activated

    // Initialize Git service
    gitService = new GitService();
    await gitService.initialize();

    // Initialize Blame Controller
    blameController = new BlameController(gitService);

    // Initialize Branch Tree View
    const branchTreeProvider = new BranchTreeProvider(gitService);
    const branchTreeView = vscode.window.createTreeView('gitj.branches', {
        treeDataProvider: branchTreeProvider,
        showCollapseAll: true
    });

    // Initialize Log Webview
    const logViewProvider = new LogViewProvider(context.extensionUri, gitService, context);
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider('gitj.log', logViewProvider)
    );

    // Initialize File History Tree View
    const fileHistoryProvider = new FileHistoryProvider(gitService);
    const fileHistoryTreeView = vscode.window.createTreeView('gitj.fileHistory', {
        treeDataProvider: fileHistoryProvider,
        showCollapseAll: true
    });

    // Register all commands
    registerCommands(context, gitService, blameController, branchTreeProvider, logViewProvider, fileHistoryProvider);

    // Listen for active editor changes to update file history
    context.subscriptions.push(
        vscode.window.onDidChangeActiveTextEditor(editor => {
            if (editor) {
                fileHistoryProvider.setFile(editor.document.uri);
            }
        })
    );

    // Initialize with current editor
    if (vscode.window.activeTextEditor) {
        fileHistoryProvider.setFile(vscode.window.activeTextEditor.document.uri);
    }

    // Add disposables
    context.subscriptions.push(branchTreeView);
    context.subscriptions.push(fileHistoryTreeView);
    context.subscriptions.push(blameController);
}

export function deactivate(): void {
    if (blameController) {
        blameController.dispose();
    }
}


