import * as vscode from 'vscode';

/** Mermaid chart types that become native Word charts, all three confirmed in real Word (CHECKLIST Rounds 4-5). */
const CHART_TYPES = ['pie', 'xychart', 'radar'];

/** `md2nativedocx.nativeCharts.enabled` (default on, UX review D2): which Mermaid chart types become native
 * Word charts. Shared with the CodeLens/hover planner (`diagramPlan.ts`). */
export function nativeChartTypesSetting(): string[] {
  const config = vscode.workspace.getConfiguration('md2nativedocx');
  return config.get<boolean>('nativeCharts.enabled', true) ? [...CHART_TYPES] : [];
}

/** `md2nativedocx.document.language`: the document's language when the Markdown sets no `lang:`. Empty means
 * VS Code's display language (`vscode.env.language`, e.g. `fr` or `zh-cn`): the person exports for themselves,
 * as in the Word add-in, which takes Word's. The CLI completes a tag without a region (`fr` → `fr-FR`) and
 * refuses a value that is not a tag; the setting's `pattern` flags one in the Settings UI first. */
export function documentLanguageSetting(): string {
  const chosen = vscode.workspace.getConfiguration('md2nativedocx').get<string>('document.language', '').trim();
  return chosen || vscode.env.language;
}

/** `md2nativedocx.sandbox.enabled`, for Markdown the user did not write. On as soon as any scope turns it on:
 * a repository's `.vscode/settings.json` can switch it on for its files but never off against the user's own
 * settings, since the files it protects against may come with that repository. Shared with the settings panel,
 * which shows this effective value. */
export function sandboxEnabledSetting(): boolean {
  const inspected = vscode.workspace.getConfiguration('md2nativedocx').inspect<boolean>('sandbox.enabled');
  return [inspected?.globalValue, inspected?.workspaceValue, inspected?.workspaceFolderValue].includes(true);
}
