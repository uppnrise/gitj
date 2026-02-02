import * as vscode from 'vscode';
import { GitService, GitBlameInfo } from '../../services/gitService';
import { formatDate, truncateString, shortHash } from '../../utils/formatters';
import { UI_CONSTANTS, getErrorMessage } from '../../constants';

export class BlameController implements vscode.Disposable {
    private readonly disposables: vscode.Disposable[] = [];
    private readonly blameData = new Map<string, GitBlameInfo[]>();
    private readonly enabled = new Map<string, boolean>();
    private readonly decorationType: vscode.TextEditorDecorationType;
    private readonly hoverDecorationType: vscode.TextEditorDecorationType;

    constructor(private readonly gitService: GitService) {
        this.decorationType = this.createDecorationType();
        this.hoverDecorationType = this.createHoverDecorationType();
        this.registerEventListeners();
    }

    private createDecorationType(): vscode.TextEditorDecorationType {
        return vscode.window.createTextEditorDecorationType({
            before: {
                margin: '0 1em 0 0',
                width: '25em',
                textDecoration: 'none',
            },
            rangeBehavior: vscode.DecorationRangeBehavior.ClosedOpen,
        });
    }

    private createHoverDecorationType(): vscode.TextEditorDecorationType {
        return vscode.window.createTextEditorDecorationType({
            backgroundColor: new vscode.ThemeColor('gitJ.blame.background'),
            isWholeLine: true,
        });
    }

    private registerEventListeners(): void {
        // Listen for active editor changes
        this.disposables.push(
            vscode.window.onDidChangeActiveTextEditor(editor => {
                if (editor) {
                    this.updateBlameForEditor(editor);
                }
            })
        );

        // Listen for document saves
        this.disposables.push(
            vscode.workspace.onDidSaveTextDocument(document => {
                const editor = vscode.window.visibleTextEditors.find(
                    e => e.document === document
                );
                if (editor && this.enabled.get(document.uri.toString())) {
                    this.refreshBlame(editor);
                }
            })
        );

        // Listen for selection changes to highlight current line blame
        this.disposables.push(
            vscode.window.onDidChangeTextEditorSelection(event => {
                this.updateHoverLine(event.textEditor);
            })
        );
    }

    async toggle(editor: vscode.TextEditor): Promise<void> {
        const uri = editor.document.uri.toString();
        const isEnabled = this.enabled.get(uri) ?? false;

        if (isEnabled) {
            this.disable(editor);
        } else {
            await this.enable(editor);
        }
    }

    private async enable(editor: vscode.TextEditor): Promise<void> {
        const uri = editor.document.uri.toString();
        this.enabled.set(uri, true);
        await this.refreshBlame(editor);
    }

    private disable(editor: vscode.TextEditor): void {
        const uri = editor.document.uri.toString();
        this.enabled.set(uri, false);
        this.blameData.delete(uri);
        this.clearDecorations(editor);
    }

    private clearDecorations(editor: vscode.TextEditor): void {
        editor.setDecorations(this.decorationType, []);
        editor.setDecorations(this.hoverDecorationType, []);
    }

    private async refreshBlame(editor: vscode.TextEditor): Promise<void> {
        const uri = editor.document.uri;

        if (uri.scheme !== 'file') {
            return;
        }

        try {
            const blameInfo = await this.gitService.getBlame(uri.fsPath);
            this.blameData.set(uri.toString(), blameInfo);
            this.updateDecorations(editor, blameInfo);
        } catch (error) {
            const errorMsg = getErrorMessage(error as Error);
            vscode.window.showErrorMessage(`Failed to get blame info: ${errorMsg}`);
        }
    }

    private updateBlameForEditor(editor: vscode.TextEditor): void {
        const uri = editor.document.uri.toString();
        const blameInfo = this.blameData.get(uri);

        if (this.enabled.get(uri) && blameInfo) {
            this.updateDecorations(editor, blameInfo);
        }
    }

    private updateDecorations(editor: vscode.TextEditor, blameInfo: GitBlameInfo[]): void {
        const config = vscode.workspace.getConfiguration('gitJ.blame');
        const dateFormatStr = config.get<string>('dateFormat', UI_CONSTANTS.DEFAULT_DATE_FORMAT);

        const lineBlameMap = this.buildLineBlameMap(blameInfo);
        const decorations = this.buildDecorations(editor, lineBlameMap, dateFormatStr);

        editor.setDecorations(this.decorationType, decorations);
    }

    private buildLineBlameMap(blameInfo: GitBlameInfo[]): Map<number, GitBlameInfo> {
        const lineBlameMap = new Map<number, GitBlameInfo>();
        for (const blame of blameInfo) {
            lineBlameMap.set(blame.lineNumber - 1, blame);
        }
        return lineBlameMap;
    }

    private buildDecorations(
        editor: vscode.TextEditor,
        lineBlameMap: Map<number, GitBlameInfo>,
        dateFormatStr: string
    ): vscode.DecorationOptions[] {
        const decorations: vscode.DecorationOptions[] = [];

        for (let lineNumber = 0; lineNumber < editor.document.lineCount; lineNumber++) {
            const blame = lineBlameMap.get(lineNumber);
            if (!blame) {
                continue;
            }

            const formattedDate = formatDate(blame.date, dateFormatStr);
            const author = truncateString(blame.author, UI_CONSTANTS.AUTHOR_MAX_LENGTH, true);
            const text = `${formattedDate} ${author}`;

            const range = new vscode.Range(lineNumber, 0, lineNumber, 0);

            decorations.push({
                range,
                renderOptions: {
                    before: {
                        contentText: text,
                        color: new vscode.ThemeColor('gitJ.blame.foreground'),
                        fontStyle: 'normal',
                        fontWeight: 'normal',
                    }
                },
                hoverMessage: this.createHoverMessage(blame)
            });
        }

        return decorations;
    }

    private createHoverMessage(blame: GitBlameInfo): vscode.MarkdownString {
        const md = new vscode.MarkdownString();
        md.isTrusted = true;
        md.supportHtml = true;

        md.appendMarkdown(`**${blame.author}** <${blame.authorEmail}>\n\n`);
        md.appendMarkdown(`📅 ${blame.date.toLocaleString()}\n\n`);
        md.appendMarkdown(`🔗 \`${shortHash(blame.hash)}\`\n\n`);
        md.appendMarkdown(`---\n\n`);
        md.appendMarkdown(`${blame.summary}\n\n`);
        md.appendMarkdown(
            `[Show Commit](command:gitj.showCommitDetails?${encodeURIComponent(JSON.stringify(blame.hash))})`
        );

        return md;
    }

    private updateHoverLine(editor: vscode.TextEditor): void {
        const uri = editor.document.uri.toString();
        if (!this.enabled.get(uri)) {
            return;
        }

        const selection = editor.selection;
        const lineNumber = selection.active.line;
        const lineText = editor.document.lineAt(lineNumber).text;

        const range = new vscode.Range(lineNumber, 0, lineNumber, lineText.length);
        editor.setDecorations(this.hoverDecorationType, [{ range }]);
    }

    dispose(): void {
        this.decorationType.dispose();
        this.hoverDecorationType.dispose();
        this.disposables.forEach(d => d.dispose());
    }
}


