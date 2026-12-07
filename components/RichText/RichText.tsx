import { $getRoot, $insertNodes, CLEAR_EDITOR_COMMAND, defineExtension, EditorState, LexicalEditor } from 'lexical';
import { $generateHtmlFromNodes, $generateNodesFromDOM } from '@lexical/html';
import { ClearEditorExtension } from '@lexical/extension';
import { HistoryExtension } from '@lexical/history';
import { ListExtension } from '@lexical/list';
import { RichTextExtension } from '@lexical/rich-text';

import { LexicalExtensionComposer } from '@lexical/react/LexicalExtensionComposer';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import ToolbarPlugin from './ToolBar';
import { AutoLinkWithMatchersExtension } from './AutoLinkPlugin';
import { ValidatedLinkExtension } from './LinkPlugin';
import { ImagesExtension } from './ImagePlugin';
import { SpoilerExtension } from './SpoilerPlugin';
import { EmojiExtension } from './EmojiPlugin';
import { VideoExtension } from './VideoPlugin';
import { useTranslations } from 'next-intl';
import { useEffect, useImperativeHandle, useRef, type JSX } from 'react';

export interface EnabledTools {
  undo?: boolean;
  redo?: boolean;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  list?: boolean;
  style?: boolean;
  color?: boolean;
  fill?: boolean;
  align?: boolean;
  link?: boolean;
  image?: boolean;
  spoiler?: boolean;
  gif?: boolean;
  emoji?: boolean;
  video?: boolean;
}

const theme = {
        code: 'font-mono',
        heading: {
          h1: 'text-2xl font-bold',
          h2: 'text-xl font-bold',
          h3: 'text-lg font-bold',
          h4: 'text-base font-bold',
          h5: 'text-sm font-bold',
        },
        image: 'editor-image',
        link: 'editor-link',
        list: {
          listitem: 'editor-listitem',
          nested: {
            listitem: 'editor-nested-listitem',
          },
          ol: 'editor-list-ol',
          ul: 'editor-list-ul',
        },
        ltr: 'ltr',
        paragraph: 'editor-paragraph',
        placeholder: 'editor-placeholder',
        quote: 'editor-quote',
        rtl: 'rtl',
        text: {
          bold: 'font-bold',
          code: 'font-mono',
          hashtag: 'editor-text-hashtag',
          italic: 'italic',
          overflowed: 'editor-text-overflowed',
          strikethrough: 'line-through',
          underline: 'underline',
          underlineStrikethrough: 'editor-text-underlineStrikethrough',
        },
}

/**
 * Everything the editor can do. Each extension brings the nodes it needs, so there's no separate
 * node list to keep in sync. Defined once at module scope: the composer builds a fresh editor from
 * it for every RichText on the page.
 */
const EditorExtension = defineExtension({
    name: 'mccreations/RichText',
    namespace: 'MyEditor',
    theme,
    // Log errors during Lexical updates instead of throwing, so Lexical can recover without losing user data
    onError: (error) => console.error(error),
    dependencies: [
        RichTextExtension,
        HistoryExtension,
        ListExtension,
        ValidatedLinkExtension,
        AutoLinkWithMatchersExtension,
        ClearEditorExtension,
        ImagesExtension,
        SpoilerExtension,
        EmojiExtension,
        VideoExtension,
    ],
});

/**
 * Plugin that provides reset functionality
 */
function ResetPlugin({ resetRef }: { resetRef: React.RefObject<{ reset: () => void } | null> }): JSX.Element {
    const [editor] = useLexicalComposerContext();
    
    useImperativeHandle(resetRef, () => ({
        reset: () => {
            editor.dispatchCommand(CLEAR_EDITOR_COMMAND, undefined);
        }
    }));
    
    return <></>;
}

/**
 * Load preset HTML into the editor. This happens once, when the HTML first arrives: later changes to
 * `html` (e.g. SWR refetching the creation when the window regains focus) must not throw away what
 * the user has typed. To load different content, remount the editor with a new `key`.
 * @param html The HTML string to load
 */
function LoadHTMLPlugin({ html }: { html: string }): JSX.Element {
    const [editor] = useLexicalComposerContext();
    const loaded = useRef(false);
    useEffect(() => {
      if(loaded.current || html.length === 0) return;
      loaded.current = true;
      editor.update(() => {
        try {
          const parser = new DOMParser();
          // HTML sanitization is handled in the API
          const dom = parser.parseFromString(html, "text/html");

          const nodes = $generateNodesFromDOM(editor, dom);

          $getRoot().clear();

          $insertNodes(nodes);
        } catch(e) {
          console.error(e);
        }
      });
    }, [html, editor])
    return <></>;
}

/**
 * The RichText component is a rich text editor that uses Lexical
 * @param sendOnChange The function to call when the text in the editor changes
 * @param initialValue The initial value of the editor
 * @param resetRef A ref that can be used to reset the editor content
 * @returns 
 */
export default function RichText({ sendOnChange, initialValue, className, resetRef, id, enabledTools, placeholder }: { 
    sendOnChange: (state: string) => void, 
    initialValue?: string, 
    className?: string,
    resetRef?: React.RefObject<{ reset: () => void } | null>,
    id?: string,
    enabledTools?: EnabledTools,
    placeholder?: string
}) {

    const t = useTranslations()


    const onChange = (editorState: EditorState, editor: LexicalEditor, tags: Set<string>) => {
        editorState.read(() => {
            let html = $generateHtmlFromNodes(editor, null);
            sendOnChange(html);
        })
    }

    const placeholderText = placeholder ?? t('Components.RichText.placeholder')

    return (
        <LexicalExtensionComposer extension={EditorExtension} contentEditable={null}>
            <div className={`border-1 border-white/15 ${className}`}>
                <ToolbarPlugin enabledTools={enabledTools} />
                <div className={`border-t-1 border-white/15 relative ${className}`}>
                    <ContentEditable
                        id={id}
                        className={`min-h-[200px] px-3 py-1 ${className}`}
                        aria-placeholder={placeholderText}
                        placeholder={<div className="editor-placeholder">{placeholderText}</div>}
                    />
                </div>
            </div>
            <LoadHTMLPlugin html={initialValue || ""} />
            {resetRef && <ResetPlugin resetRef={resetRef} />}
            <OnChangePlugin onChange={onChange} ignoreSelectionChange={true}/>
        </LexicalExtensionComposer>
    );
}
