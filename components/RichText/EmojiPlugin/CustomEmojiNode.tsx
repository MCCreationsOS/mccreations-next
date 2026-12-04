import type {
  DOMConversionMap,
  DOMConversionOutput,
  DOMExportOutput,
  LexicalNode,
  NodeKey,
  SerializedLexicalNode,
  Spread,
} from 'lexical';
import { $applyNodeReplacement, DecoratorNode } from 'lexical';
import type { JSX } from 'react';

export type CustomEmojiPayload = {
  /** The emoji's id from CUSTOM_EMOJIS; stored in saved content */
  id: string;
  /** Shown as `:name:` in alt text and plain-text previews */
  name: string;
  src: string;
};

export type SerializedCustomEmojiNode = Spread<CustomEmojiPayload, SerializedLexicalNode>;

function $convertEmojiElement(domNode: HTMLElement): DOMConversionOutput | null {
  const img = domNode as HTMLImageElement;
  const id = img.getAttribute('data-emoji');
  if (!id) return null;
  const name = (img.getAttribute('alt') ?? id).replace(/^:|:$/g, '');
  return { node: $createCustomEmojiNode({ id, name, src: img.getAttribute('src') ?? '' }) };
}

/**
 * An inline image emoji (a site-specific custom emoji). Standard emojis are inserted as plain text
 * and don't need a node.
 */
export class CustomEmojiNode extends DecoratorNode<JSX.Element> {
  __id: string;
  __name: string;
  __src: string;

  static getType(): string {
    return 'custom-emoji';
  }

  static clone(node: CustomEmojiNode): CustomEmojiNode {
    return new CustomEmojiNode(node.__id, node.__name, node.__src, node.__key);
  }

  constructor(id: string, name: string, src: string, key?: NodeKey) {
    super(key);
    this.__id = id;
    this.__name = name;
    this.__src = src;
  }

  static importJSON(serialized: SerializedCustomEmojiNode): CustomEmojiNode {
    return $createCustomEmojiNode(serialized);
  }

  exportJSON(): SerializedCustomEmojiNode {
    return { ...super.exportJSON(), id: this.__id, name: this.__name, src: this.__src };
  }

  // Saved as an <img> the API's sanitizer keeps (class and data-* survive), styled by .mc-emoji
  exportDOM(): DOMExportOutput {
    const img = document.createElement('img');
    img.className = 'mc-emoji';
    img.setAttribute('src', this.__src);
    img.setAttribute('alt', `:${this.__name}:`);
    img.setAttribute('title', `:${this.__name}:`);
    img.setAttribute('data-emoji', this.__id);
    return { element: img };
  }

  // Outranks ImageNode's <img> conversion (priority 0), but only for images marked as emojis
  static importDOM(): DOMConversionMap | null {
    return {
      img: (domNode: HTMLElement) =>
        domNode.hasAttribute('data-emoji') ? { conversion: $convertEmojiElement, priority: 1 } : null,
    };
  }

  createDOM(): HTMLElement {
    return document.createElement('span');
  }

  updateDOM(): false {
    return false;
  }

  isInline(): boolean {
    return true;
  }

  getTextContent(): string {
    return `:${this.__name}:`;
  }

  decorate(): JSX.Element {
    return <img className="mc-emoji" src={this.__src} alt={`:${this.__name}:`} title={`:${this.__name}:`} draggable={false} />;
  }
}

export function $createCustomEmojiNode({ id, name, src }: CustomEmojiPayload): CustomEmojiNode {
  return $applyNodeReplacement(new CustomEmojiNode(id, name, src));
}

export function $isCustomEmojiNode(node: LexicalNode | null | undefined): node is CustomEmojiNode {
  return node instanceof CustomEmojiNode;
}
