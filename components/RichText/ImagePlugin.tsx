import {$wrapNodeInElement, mergeRegister} from '@lexical/utils';
import {
  $createParagraphNode,
  $createRangeSelection,
  $getSelection,
  $insertNodes,
  $isNodeSelection,
  $isRootOrShadowRoot,
  $setSelection,
  COMMAND_PRIORITY_EDITOR,
  COMMAND_PRIORITY_HIGH,
  COMMAND_PRIORITY_LOW,
  createCommand,
  defineExtension,
  DRAGOVER_COMMAND,
  DRAGSTART_COMMAND,
  DROP_COMMAND,
  LexicalCommand,
  LexicalEditor,
  LexicalNode,
} from 'lexical';
import { useEffect, useRef, useState, type JSX } from 'react';
import * as React from 'react';

import landscapeImage from '../../images/landscape.jpg';
import yellowFlowerImage from '../../images/yellow-flower.jpg';
import {
  $createImageNode,
  $isImageNode,
  ImageNode,
  ImagePayload,
} from './nodes/ImageNode';
// import FormComponent from '@/components/Form/Form';
// import PopupComponent, { Popup } from '@/components/Popup/Popup';
// import SecondaryButton from '@/components/Buttons/SecondaryButton';
import {useTranslations} from 'next-intl';
import { useForm } from '@tanstack/react-form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ChevronDown, Image as ImageIcon, Upload } from 'lucide-react';
import { Uploader } from '@/app/api/upload';
import { useTokenOrKey } from '@/app/api/hooks/users';
import { toast } from 'sonner';

export type InsertImagePayload = Readonly<ImagePayload>;

const getDOMSelection = (targetWindow: Window | null): Selection | null =>
  (targetWindow || window).getSelection();

export const INSERT_IMAGE_COMMAND: LexicalCommand<InsertImagePayload> =
  createCommand('INSERT_IMAGE_COMMAND');

export function InsertImageUriDialogBody({
  onClick,
}: {
  onClick: (payload: InsertImagePayload) => void;
}) {
  const t = useTranslations()
  const form = useForm({
    defaultValues: {
      src: '',
      altText: '',
    },
    onSubmit:({value}) => {
      onClick(value)
    }

  })

  return (
    <>
    <form onSubmit={(e) => {
        e.preventDefault()
        e.stopPropagation()
        form.handleSubmit()
    }} className='flex flex-col gap-2'>
      <form.Field name="src" children={(field) => (
        <>
          <Input value={field.state.value} onBlur={field.handleBlur} onChange={(e) => {field.handleChange(e.target.value)}} placeholder={t('Components.RichText.Image.url')} />
        </>
      )}/>
      <form.Field name="altText" children={(field) => (
        <>
          <Input value={field.state.value} onBlur={field.handleBlur} onChange={(e) => {field.handleChange(e.target.value)}} placeholder={t('Components.RichText.Image.alt_text')} />
        </>
      )}/>
      <Button type="submit"><span>{t('Components.RichText.Image.insert')}</span></Button>
    </form>
    </>
  );
}

/**
 * Toolbar control for images. The icon opens the file picker and uploads straight away; the chevron
 * opens a small menu to upload or insert an image from a link instead.
 *
 * The file input lives here, outside the popover, so it stays mounted while the system file picker
 * has focus (a popover would close and unmount it, losing the chosen file).
 */
export function InsertImageButton({
  activeEditor,
}: {
  activeEditor: LexicalEditor;
}): JSX.Element {
  const t = useTranslations()
  const {token} = useTokenOrKey();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const insert = (payload: InsertImagePayload) => {
    activeEditor.dispatchCommand(INSERT_IMAGE_COMMAND, payload);
  };

  const pickFile = () => {
    setMenuOpen(false);
    fileInputRef.current?.click();
  };

  const upload = (file: File) => {
    setUploading(true);
    const toastId = toast.loading(t('Components.RichText.Images.uploading'));
    const uploader = new Uploader([file], token, "comment");
    uploader.onComplete = (uploadedFiles) => {
      toast.dismiss(toastId);
      setUploading(false);
      const location = uploadedFiles[0]?.location;
      if (location) insert({src: location, altText: ""});
    };
    uploader.onError = (error) => {
      toast.error(error.message, {id: toastId});
      setUploading(false);
    };
    uploader.upload().catch(() => { /* reported through onError */ });
  };

  return (
    <div className="flex items-stretch">
      <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={(e) => {
        const file = e.target.files?.[0];
        // Clear it so picking the same file again still fires onChange
        e.target.value = "";
        if (file) upload(file);
      }} />
      <button className="p-2 m-0 cursor-pointer hover:bg-white/10 disabled:opacity-50 disabled:cursor-wait" type="button" disabled={uploading}
        aria-label={t("Components.RichText.Toolbar.image")} title={t('Components.RichText.Images.upload')} onClick={pickFile}>
        <ImageIcon className="w-4 h-4" />
      </button>
      <Popover open={menuOpen} onOpenChange={setMenuOpen}>
        <PopoverTrigger asChild>
          <button className="px-0.5 m-0 cursor-pointer hover:bg-white/10" type="button" aria-label={t('Components.RichText.Images.more_options')}>
            <ChevronDown className="w-3 h-3" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="p-3 flex flex-col gap-3">
          <Button variant="secondary" type="button" disabled={uploading} onClick={pickFile}>
            <span className="flex items-center gap-2"><Upload className="w-4 h-4" />{t('Components.RichText.Images.upload')}</span>
          </Button>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-white/15" />{t('Components.RichText.Images.from_link')}<div className="h-px flex-1 bg-white/15" />
          </div>
          <InsertImageUriDialogBody onClick={(payload) => {
            insert(payload);
            setMenuOpen(false);
          }} />
        </PopoverContent>
      </Popover>
    </div>
  );
}

/**
 * Inserting, dragging and dropping images. Brings its own ImageNode, so the editor doesn't need to list it.
 */
export const ImagesExtension = defineExtension({
  name: 'mccreations/Images',
  nodes: () => [ImageNode],
  register: (editor) =>
    mergeRegister(
      editor.registerCommand<InsertImagePayload>(
        INSERT_IMAGE_COMMAND,
        (payload) => {
          const imageNode = $createImageNode(payload);
          $insertNodes([imageNode]);
          if ($isRootOrShadowRoot(imageNode.getParentOrThrow())) {
            $wrapNodeInElement(imageNode, $createParagraphNode).selectEnd();
          }

          return true;
        },
        COMMAND_PRIORITY_EDITOR,
      ),
      editor.registerCommand<DragEvent>(
        DRAGSTART_COMMAND,
        (event) => {
          return $onDragStart(event);
        },
        COMMAND_PRIORITY_HIGH,
      ),
      editor.registerCommand<DragEvent>(
        DRAGOVER_COMMAND,
        (event) => {
          return $onDragover(event);
        },
        COMMAND_PRIORITY_LOW,
      ),
      editor.registerCommand<DragEvent>(
        DROP_COMMAND,
        (event) => {
          return $onDrop(event, editor);
        },
        COMMAND_PRIORITY_HIGH,
      ),
    ),
});

function $onDragStart(event: DragEvent): boolean {
  const TRANSPARENT_IMAGE =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const img = document.createElement('img');
  img.src = TRANSPARENT_IMAGE;
  const node = $getImageNodeInSelection();
  if (!node) {
    return false;
  }
  const dataTransfer = event.dataTransfer;
  if (!dataTransfer) {
    return false;
  }
  dataTransfer.setData('text/plain', '_');
  dataTransfer.setDragImage(img, 0, 0);
  dataTransfer.setData(
    'application/x-lexical-drag',
    JSON.stringify({
      data: {
        altText: node.__altText,
        caption: node.__caption,
        height: node.__height,
        key: node.getKey(),
        maxWidth: node.__maxWidth,
        showCaption: node.__showCaption,
        src: node.__src,
        width: node.__width,
      },
      type: 'image',
    }),
  );

  return true;
}

function $onDragover(event: DragEvent): boolean {
  const node = $getImageNodeInSelection();
  if (!node) {
    return false;
  }
  if (!canDropImage(event)) {
    event.preventDefault();
  }
  return true;
}

function $onDrop(event: DragEvent, editor: LexicalEditor): boolean {
  const node = $getImageNodeInSelection();
  if (!node) {
    return false;
  }
  const data = getDragImageData(event);
  if (!data) {
    return false;
  }
  event.preventDefault();
  if (canDropImage(event)) {
    const range = getDragSelection(event);
    node.remove();
    const rangeSelection = $createRangeSelection();
    if (range !== null && range !== undefined) {
      rangeSelection.applyDOMRange(range);
    }
    $setSelection(rangeSelection);
    editor.dispatchCommand(INSERT_IMAGE_COMMAND, data);
  }
  return true;
}

function $getImageNodeInSelection(): ImageNode | null {
  const selection = $getSelection();
  if (!$isNodeSelection(selection)) {
    return null;
  }
  const nodes = selection.getNodes();
  const node = nodes[0];
  return $isImageNode(node) ? node : null;
}

function getDragImageData(event: DragEvent): null | InsertImagePayload {
  const dragData = event.dataTransfer?.getData('application/x-lexical-drag');
  if (!dragData) {
    return null;
  }
  const {type, data} = JSON.parse(dragData);
  if (type !== 'image') {
    return null;
  }

  return data;
}

declare global {
  interface DragEvent {
    rangeOffset?: number;
    rangeParent?: Node;
  }
}

function canDropImage(event: DragEvent): boolean {
  const target = event.target;
  return !!(
    target &&
    target instanceof HTMLElement &&
    !target.closest('code, span.editor-image') &&
    target.parentElement &&
    target.parentElement.closest('div.ContentEditable__root')
  );
}

function getDragSelection(event: DragEvent): Range | null | undefined {
  let range;
  const target = event.target as null | Element | Document;
  const targetWindow =
    target == null
      ? null
      : target.nodeType === 9
      ? (target as Document).defaultView
      : (target as Element).ownerDocument.defaultView;
  const domSelection = getDOMSelection(targetWindow);
  if (document.caretRangeFromPoint) {
    range = document.caretRangeFromPoint(event.clientX, event.clientY);
  } else if (event.rangeParent && domSelection !== null) {
    domSelection.collapse(event.rangeParent, event.rangeOffset || 0);
    range = domSelection.getRangeAt(0);
  } else {
    throw Error(`Cannot get the selection when dragging`);
  }

  return range;
}