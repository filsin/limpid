// The editor core with only the features we use: the full package ships every language.
import * as monaco from "monaco-editor/editor/editor.api.js";
// The icon font: the package does not export its stylesheets.
import "../node_modules/monaco-editor/esm/vs/base/browser/ui/codicons/codicon/codicon.css";
import "monaco-editor/editor/contrib/clipboard/browser/clipboard.js";
import "monaco-editor/editor/contrib/contextmenu/browser/contextmenu.js";
import "monaco-editor/editor/contrib/cursorUndo/browser/cursorUndo.js";
import "monaco-editor/editor/contrib/find/browser/findController.js";
import "monaco-editor/editor/contrib/folding/browser/folding.js";
import "monaco-editor/editor/contrib/indentation/browser/indentation.js";
import "monaco-editor/editor/contrib/linesOperations/browser/linesOperations.js";
import "monaco-editor/editor/contrib/multicursor/browser/multicursor.js";
import "monaco-editor/editor/contrib/wordOperations/browser/wordOperations.js";
import EditorWorker from "monaco-editor/editor/editor.worker.js?worker";

export const LANGUAGE = "limpid";

self.MonacoEnvironment = { getWorker: () => new EditorWorker() };
monaco.languages.register({ id: LANGUAGE });

const shared = { inherit: true, rules: [] };
monaco.editor.defineTheme("limpid-light", {
  ...shared,
  base: "vs",
  colors: {
    "editor.background": "#ffffff",
    "editor.foreground": "#1a1a1a",
    "editorLineNumber.foreground": "#6b6b6b",
    "editor.lineHighlightBackground": "#f1f1f1",
    "editor.lineHighlightBorder": "#00000000",
    "editorIndentGuide.background1": "#d4d4d4",
    "editorIndentGuide.activeBackground1": "#a0a0a0",
    "editor.foldBackground": "#00000000",
  },
});
monaco.editor.defineTheme("limpid-dark", {
  ...shared,
  base: "vs-dark",
  colors: {
    "editor.background": "#000000",
    "editor.foreground": "#e6e6e6",
    "editorLineNumber.foreground": "#8a8a8a",
    "editor.lineHighlightBackground": "#141414",
    "editor.lineHighlightBorder": "#00000000",
    "editorIndentGuide.background1": "#333333",
    "editorIndentGuide.activeBackground1": "#666666",
    "editor.foldBackground": "#00000000",
  },
});

const dark = matchMedia("(prefers-color-scheme: dark)");
const applyTheme = () => monaco.editor.setTheme(dark.matches ? "limpid-dark" : "limpid-light");
dark.addEventListener("change", applyTheme);
applyTheme();

export { monaco };
