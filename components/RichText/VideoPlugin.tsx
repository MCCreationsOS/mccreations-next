import { useState, type JSX } from 'react';
import {
  $applyNodeReplacement,
  COMMAND_PRIORITY_EDITOR,
  createCommand,
  defineExtension,
  type DOMConversionMap,
  type DOMConversionOutput,
  type DOMExportOutput,
  type ElementFormatType,
  type LexicalCommand,
  type LexicalEditor,
  type LexicalNode,
  type NodeKey,
  type Spread,
} from 'lexical';
import { $insertNodeToNearestRoot } from '@lexical/utils';
import { BlockWithAlignableContents } from '@lexical/react/LexicalBlockWithAlignableContents';
import { DecoratorBlockNode, type SerializedDecoratorBlockNode } from '@lexical/react/LexicalDecoratorBlockNode';
import { useTranslations } from 'next-intl';
import { SquarePlay } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  parseVideoUrl,
  PROVIDER_NAMES,
  validVideo,
  videoAttributes,
  videoFromAttributes,
  videoIframeAttributes,
  videoWatchUrl,
  type VideoAlign,
  type VideoRef,
} from '@/lib/videoEmbeds';

export type SerializedVideoNode = Spread<{ video: VideoRef }, SerializedDecoratorBlockNode>;

export const INSERT_VIDEO_COMMAND: LexicalCommand<VideoRef> = createCommand('INSERT_VIDEO_COMMAND');

/** Lexical's alignment formats, narrowed to the ones a video uses */
function alignFor(format: ElementFormatType): VideoAlign | undefined {
  if (format === 'center') return 'center';
  if (format === 'right' || format === 'end') return 'right';
  return undefined;
}

function $convertPlaceholder(domNode: HTMLElement): DOMConversionOutput | null {
  const video = videoFromAttributes((name) => domNode.getAttribute(name));
  if (!video) return null;
  return { node: $createVideoNode(video.ref, video.align ?? '') };
}

/** Pasted embed code, or HTML saved by something that kept the iframe */
function $convertIframe(domNode: HTMLElement): DOMConversionOutput | null {
  const ref = parseVideoUrl(domNode.getAttribute('src') ?? '');
  return ref ? { node: $createVideoNode(ref) } : null;
}

/**
 * A YouTube or Vimeo video, as its own block. Saved as a placeholder div with a link inside, which
 * `renderVideoEmbeds` (lib/videoEmbeds) turns into a player wherever the content is shown.
 */
export class VideoNode extends DecoratorBlockNode {
  __video: VideoRef;

  static getType(): string {
    return 'video';
  }

  static clone(node: VideoNode): VideoNode {
    return new VideoNode(node.__video, node.__format, node.__key);
  }

  constructor(video: VideoRef, format?: ElementFormatType, key?: NodeKey) {
    super(format, key);
    this.__video = video;
  }

  static importJSON(serialized: SerializedVideoNode): VideoNode {
    return $createVideoNode(serialized.video, serialized.format);
  }

  exportJSON(): SerializedVideoNode {
    return { ...super.exportJSON(), type: 'video', version: 1, video: this.__video };
  }

  exportDOM(): DOMExportOutput {
    const div = document.createElement('div');
    for (const [name, value] of Object.entries(videoAttributes(this.__video, alignFor(this.__format)))) {
      div.setAttribute(name, value);
    }
    const link = document.createElement('a');
    link.href = videoWatchUrl(this.__video);
    link.textContent = videoWatchUrl(this.__video);
    div.append(link);
    return { element: div };
  }

  static importDOM(): DOMConversionMap | null {
    return {
      div: (domNode: HTMLElement) =>
        domNode.hasAttribute('data-video-provider') ? { conversion: $convertPlaceholder, priority: 2 } : null,
      iframe: () => ({ conversion: $convertIframe, priority: 1 }),
    };
  }

  getTextContent(): string {
    return videoWatchUrl(this.__video);
  }

  decorate(): JSX.Element {
    return <VideoBlock video={this.__video} format={this.__format} nodeKey={this.getKey()} />;
  }
}

export function $createVideoNode(video: VideoRef, format: ElementFormatType = ''): VideoNode {
  return $applyNodeReplacement(new VideoNode(video, format));
}

export function $isVideoNode(node: LexicalNode | null | undefined): node is VideoNode {
  return node instanceof VideoNode;
}

/**
 * The player inside the editor. The iframe takes its own clicks, so the frame around it is what
 * selects the block (to delete it with Backspace, or align it).
 */
function VideoBlock({ video, format, nodeKey }: { video: VideoRef, format: ElementFormatType, nodeKey: NodeKey }) {
  const iframe = videoIframeAttributes(video);
  return (
    <BlockWithAlignableContents format={format} nodeKey={nodeKey}
      className={{ base: 'video-embed-editor', focus: 'video-embed-editor--focus' }}>
      <div className={`video-embed${video.portrait ? ' video-embed--portrait' : ''}`}>
        <iframe {...iframe} />
      </div>
    </BlockWithAlignableContents>
  );
}

export const VideoExtension = defineExtension({
  name: 'mccreations/Video',
  nodes: () => [VideoNode],
  register: (editor) =>
    editor.registerCommand<VideoRef>(
      INSERT_VIDEO_COMMAND,
      (video) => {
        if (!validVideo(video)) return false;
        $insertNodeToNearestRoot($createVideoNode(video));
        return true;
      },
      COMMAND_PRIORITY_EDITOR,
    ),
});

/** Toolbar control: paste a YouTube or Vimeo link to embed the video */
export function InsertVideoButton({ activeEditor }: { activeEditor: LexicalEditor }): JSX.Element {
  const t = useTranslations('Components.RichText');
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const video = url.trim() ? parseVideoUrl(url) : null;
  const invalid = url.trim().length > 0 && !video;

  const insert = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation(); // The editor often sits inside another form (comments, creation details)
    if (!video) return;
    activeEditor.dispatchCommand(INSERT_VIDEO_COMMAND, video);
    setOpen(false);
    setUrl('');
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="p-2 m-0 cursor-pointer hover:bg-white/10" type="button" aria-label={t('Toolbar.video')} title={t('Toolbar.video')}>
          <SquarePlay className="w-4 h-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-3">
        <form onSubmit={insert} className="flex flex-col gap-2">
          <Input type="url" autoFocus value={url} onChange={(e) => setUrl(e.target.value)}
            placeholder={t('Video.placeholder')} aria-label={t('Video.placeholder')} aria-invalid={invalid}
            aria-describedby="video-embed-help" />
          <p id="video-embed-help" className={`text-xs ${invalid ? 'text-red-400' : 'text-muted-foreground'}`}>
            {invalid ? t('Video.invalid') : video ? t('Video.found', { provider: PROVIDER_NAMES[video.provider] }) : t('Video.supported')}
          </p>
          <Button type="submit" disabled={!video}><span>{t('Video.insert')}</span></Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
