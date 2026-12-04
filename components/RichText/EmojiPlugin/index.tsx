import { useState, type JSX } from 'react';
import dynamic from 'next/dynamic';
import { $getRoot, $getSelection, $isRangeSelection, defineExtension, LexicalEditor } from 'lexical';
import { useTranslations } from 'next-intl';
import { Loader2, Smile } from 'lucide-react';
// Enums come from /primitives: importing them from the main entry would pull the dataset into the page bundle
import { Categories, type CategoryConfig, type EmojiClickData } from 'emoji-picker-react/primitives';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { $createCustomEmojiNode, CustomEmojiNode } from './CustomEmojiNode';
import { CUSTOM_EMOJIS, CUSTOM_EMOJI_GROUPS } from './customEmojis';

// The picker carries the whole emoji dataset, so it's only loaded when the popover first opens
const EmojiPicker = dynamic(() => import('emoji-picker-react'), {
  ssr: false,
  loading: () => <div className="w-[352px] h-[400px] grid place-items-center"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>,
});

/** Registers the node for custom (image) emojis */
export const EmojiExtension = defineExtension({
  name: 'mccreations/Emoji',
  nodes: () => [CustomEmojiNode],
});

// Custom emoji sections go after the standard categories: named groups first, then ungrouped ones
const CATEGORIES: (Categories | CategoryConfig)[] = [
  Categories.SUGGESTED,
  Categories.CUSTOM,
  ...CUSTOM_EMOJI_GROUPS.map(({ group, name }) => ({ category: Categories.CUSTOM, group, name })),
  Categories.SMILEYS_PEOPLE,
  Categories.ANIMALS_NATURE,
  Categories.FOOD_DRINK,
  Categories.TRAVEL_PLACES,
  Categories.ACTIVITIES,
  Categories.OBJECTS,
  Categories.SYMBOLS,
  Categories.FLAGS,
];

/**
 * Toolbar emoji picker. Standard emojis go in as text; custom emojis (see customEmojis.ts) go in as
 * inline image nodes.
 */
export function InsertEmojiButton({ activeEditor }: { activeEditor: LexicalEditor }): JSX.Element {
  const t = useTranslations('Components.RichText');
  const [open, setOpen] = useState(false);

  const insert = (emoji: EmojiClickData) => {
    activeEditor.update(() => {
      // Insert at the cursor, or at the end if the editor hasn't been focused yet
      let selection = $getSelection();
      if (!$isRangeSelection(selection)) selection = $getRoot().selectEnd();
      if (!$isRangeSelection(selection)) return;

      const custom = emoji.isCustom ? CUSTOM_EMOJIS.find((e) => e.id === emoji.unified || e.imgUrl === emoji.imageUrl) : undefined;
      if (custom) {
        selection.insertNodes([$createCustomEmojiNode({ id: custom.id, name: custom.names[0] ?? custom.id, src: custom.imgUrl })]);
      } else {
        selection.insertText(emoji.emoji);
      }
    });
    setOpen(false);
    activeEditor.focus();
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="p-2 m-0 cursor-pointer hover:bg-white/10" type="button" aria-label={t('Toolbar.emoji')} title={t('Toolbar.emoji')}>
          <Smile className="w-4 h-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0 overflow-hidden">
        <EmojiPicker
          className="mc-emoji-picker"
          colorScheme="dark"
          width={352}
          height={400}
          customEmojis={CUSTOM_EMOJIS}
          categories={CATEGORIES}
          previewConfig={{ showPreview: false }}
          searchPlaceholder={t('Emoji.search')}
          searchLabel={t('Emoji.search')}
          onEmojiClick={insert}
        />
      </PopoverContent>
    </Popover>
  );
}
