'use client';

/**
 * Client-only MDXEditor wrapper. Imported via next/dynamic by MarkdownEditor
 * so the heavy Lexical/ProseMirror code stays out of the SSR bundle.
 *
 * Plugin selection is the standard "rich-text + markdown shortcuts" set
 * recommended by the @mdxeditor/editor docs.
 */

import React from 'react';
import {
  MDXEditor,
  type MDXEditorMethods,
  headingsPlugin,
  listsPlugin,
  quotePlugin,
  thematicBreakPlugin,
  markdownShortcutPlugin,
  linkPlugin,
  linkDialogPlugin,
  imagePlugin,
  tablePlugin,
  codeBlockPlugin,
  codeMirrorPlugin,
  toolbarPlugin,
  UndoRedo,
  BoldItalicUnderlineToggles,
  BlockTypeSelect,
  ListsToggle,
  CreateLink,
  InsertTable,
  InsertImage,
  InsertThematicBreak,
  InsertCodeBlock,
  Separator,
} from '@mdxeditor/editor';

interface Props {
  markdown: string;
  onChange: (markdown: string) => void;
}

export default function MarkdownEditorClient({ markdown, onChange }: Props) {
  const editorRef = React.useRef<MDXEditorMethods>(null);

  return (
    <MDXEditor
      ref={editorRef}
      markdown={markdown}
      onChange={onChange}
      contentEditableClassName="prose max-w-none px-[2rem] py-[1.5rem] min-h-[24rem] outline-none"
      plugins={[
        headingsPlugin(),
        listsPlugin(),
        quotePlugin(),
        thematicBreakPlugin(),
        linkPlugin(),
        linkDialogPlugin(),
        imagePlugin(),
        tablePlugin(),
        codeBlockPlugin({ defaultCodeBlockLanguage: 'ts' }),
        codeMirrorPlugin({
          codeBlockLanguages: {
            ts: 'TypeScript',
            tsx: 'TypeScript (React)',
            js: 'JavaScript',
            jsx: 'JavaScript (React)',
            python: 'Python',
            sh: 'Shell',
            md: 'Markdown',
            json: 'JSON',
            html: 'HTML',
            css: 'CSS',
            sql: 'SQL',
            '': 'plain text',
          },
        }),
        markdownShortcutPlugin(),
        toolbarPlugin({
          toolbarContents: () => (
            <>
              <UndoRedo />
              <Separator />
              <BoldItalicUnderlineToggles />
              <Separator />
              <BlockTypeSelect />
              <Separator />
              <ListsToggle />
              <Separator />
              <CreateLink />
              <InsertTable />
              <InsertImage />
              <InsertThematicBreak />
              <InsertCodeBlock />
            </>
          ),
        }),
      ]}
    />
  );
}
