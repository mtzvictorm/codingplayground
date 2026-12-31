import { indentWithTab } from "@codemirror/commands";
import { HighlightStyle, StreamLanguage, defaultHighlightStyle, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { csharp } from "@codemirror/legacy-modes/mode/clike";
import { Compartment } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import { EditorView, basicSetup } from "codemirror";

const INDENT = "    ";

// The editor's own colors are too dark to read at night. This lists the ones C# code uses,
// with their replacements from src/styles/main.css.
const NIGHT_CODE_COLORS = {
  "#708": "var(--code-keyword)",
  "#085": "var(--code-type)",
  "#00f": "var(--code-name)",
  "#164": "var(--code-number)",
  "#a11": "var(--code-text)",
  "#e40": "var(--code-text)",
  "#219": "var(--code-constant)",
  "#940": "var(--code-comment)",
  "#404740": "var(--code-other)",
};
const nightCodeStyle = HighlightStyle.define(
  defaultHighlightStyle.specs.map((style) => ({ ...style, color: NIGHT_CODE_COLORS[style.color] ?? style.color })),
  { themeType: "dark" },
);

// This file is big, so it is a separate download that only the challenge page asks for.
// Don't import the site's own files here. The build stops if you do, because the site would then start twice.

/** Puts a C# editor inside an element and calls onChange with the new code after every edit. */
export function createCodeEditor(parent, { code, isNight, onChange }) {
  const reportChanges = EditorView.updateListener.of((update) => {
    if (update.docChanged) {
      onChange(update.state.doc.toString());
    }
  });

  const nightMode = new Compartment(); // the part of the editor that changes with the theme
  const editor = new EditorView({
    doc: code,
    parent,
    extensions: [
      basicSetup,
      keymap.of([indentWithTab]),
      StreamLanguage.define(csharp),
      indentUnit.of(INDENT),
      EditorView.contentAttributes.of({ "aria-label": "Your C# code", "aria-describedby": "keyboard-tip" }),
      syntaxHighlighting(nightCodeStyle),
      nightMode.of(EditorView.darkTheme.of(isNight)),
      reportChanges,
    ],
  });

  return {
    getCode: () => editor.state.doc.toString(),
    setCode: (newCode) => {
      const wholeDocument = { from: 0, to: editor.state.doc.length };
      editor.dispatch({ changes: { ...wholeDocument, insert: newCode } });
    },
    setNight: (isNightNow) => {
      editor.dispatch({ effects: nightMode.reconfigure(EditorView.darkTheme.of(isNightNow)) });
    },
    close: () => editor.destroy(),
  };
}
