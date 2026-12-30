import { indentWithTab } from "@codemirror/commands";
import { StreamLanguage, indentUnit } from "@codemirror/language";
import { csharp } from "@codemirror/legacy-modes/mode/clike";
import { keymap } from "@codemirror/view";
import { EditorView, basicSetup } from "codemirror";

const INDENT = "    ";

/** Puts a C# editor inside an element and calls onChange with the new code after every edit. */
export function createCodeEditor(parent, { code, onChange }) {
  const reportChanges = EditorView.updateListener.of((update) => {
    if (update.docChanged) {
      onChange(update.state.doc.toString());
    }
  });

  const editor = new EditorView({
    doc: code,
    parent,
    extensions: [
      basicSetup,
      keymap.of([indentWithTab]),
      StreamLanguage.define(csharp),
      indentUnit.of(INDENT),
      EditorView.contentAttributes.of({ "aria-label": "Your C# code", "aria-describedby": "keyboard-tip" }),
      reportChanges,
    ],
  });

  return {
    getCode: () => editor.state.doc.toString(),
    setCode: (newCode) => {
      const wholeDocument = { from: 0, to: editor.state.doc.length };
      editor.dispatch({ changes: { ...wholeDocument, insert: newCode } });
    },
    close: () => editor.destroy(),
  };
}
