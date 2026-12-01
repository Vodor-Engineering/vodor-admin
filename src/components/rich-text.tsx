"use client";

import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

// Only what the shop's product page styles (.pdesc): paragraphs, bold, italic
// and bullet lists. Anything else pasted in is dropped. The API sanitizes the HTML.
const extensions = [
  StarterKit.configure({
    heading: false,
    orderedList: false,
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    underline: false,
    link: false,
  }),
];

const tools = [
  { label: "Bold", mark: "bold", run: "toggleBold" },
  { label: "Italic", mark: "italic", run: "toggleItalic" },
  { label: "Bullet list", mark: "bulletList", run: "toggleBulletList" },
] as const;

// A rich text field. value is read once; onChange gets the HTML ("" when empty).
export default function RichText({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (html: string) => void;
}) {
  const editor = useEditor({
    extensions,
    content: value,
    immediatelyRender: false, // Next renders on the server first
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
        class: "rich-text min-h-32 px-4 py-3 outline-none",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });
  const active = useEditorState({
    editor,
    selector: ({ editor }) => Object.fromEntries(tools.map((t) => [t.mark, editor?.isActive(t.mark) ?? false])),
  });

  return (
    <div className="rounded-md border border-input bg-background shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
      <div role="toolbar" aria-label={`${label} formatting`} className="flex gap-1 border-b border-border px-2 py-1.5">
        {tools.map((t) => (
          <button
            key={t.mark}
            type="button"
            aria-pressed={active?.[t.mark] ?? false}
            disabled={!editor}
            onClick={() => editor?.chain().focus()[t.run]().run()}
            className="cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground disabled:opacity-50"
          >
            {t.label}
          </button>
        ))}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
