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

// The same colours as style.css: the editor cannot read CSS variables.
monaco.editor.defineTheme("limpid", {
  base: "vs-dark",
  inherit: true,
  rules: [],
  colors: {
    "editor.background": "#1c1e28",
    "editor.foreground": "#d9dbe7",
    "editorGutter.background": "#1c1e28",
    "editorLineNumber.foreground": "#5f647c",
    "editorLineNumber.activeForeground": "#a9aec6",
    "editorCursor.foreground": "#b9a5f0",
    "editor.selectionBackground": "#3b3f58",
    "editor.lineHighlightBackground": "#232633",
    "editor.lineHighlightBorder": "#00000000",
    "editorIndentGuide.background1": "#323648",
    "editorIndentGuide.activeBackground1": "#565c78",
    "editorGutter.foldingControlForeground": "#7a7f98",
    "editor.foldBackground": "#00000000",
    "editorWidget.background": "#232633",
    "editorWidget.border": "#2d3040",
    "menu.background": "#232633",
    "menu.foreground": "#d9dbe7",
    "menu.selectionBackground": "#313546",
    "scrollbar.shadow": "#00000000",
    "scrollbarSlider.background": "#363a4c80",
    "scrollbarSlider.hoverBackground": "#363a4c",
    "scrollbarSlider.activeBackground": "#454a60",
    focusBorder: "#00000000",
  },
});
monaco.editor.setTheme("limpid");

// The editor measures characters once: measure again when the web font arrives.
const FACES = ["400", "600", "700", "italic 400"];
void Promise.allSettled(
  FACES.map((face) => document.fonts.load(`${face} 14px "JetBrains Mono"`)),
).then(() => monaco.editor.remeasureFonts());

export { monaco };
