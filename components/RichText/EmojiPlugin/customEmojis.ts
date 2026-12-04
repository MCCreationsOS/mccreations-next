import type { CustomEmoji } from 'emoji-picker-react';

/**
 * Site-specific emojis shown in the picker alongside the standard set. Each one is an image, inserted
 * into rich text as a CustomEmojiNode and saved as `<img class="mc-emoji" data-emoji="id">`.
 *
 * To add one, put the image in /public/emojis and add an entry:
 *   { id: 'creeper', names: ['creeper', 'minecraft'], imgUrl: '/emojis/creeper.png', group: 'minecraft' }
 *
 * `id` is stored in saved content, so never change or reuse one. The first name is the one shown as
 * `:name:` in alt text and previews. Emojis with a `group` get their own section in the picker (named
 * in CUSTOM_EMOJI_GROUPS); ungrouped ones share a "Custom" section.
 *
 * Keep this array stable (module scope): the picker rebuilds its index whenever it gets a new one.
 * If custom emojis later come from the API, load them once and memoise the array.
 */
export const CUSTOM_EMOJIS: CustomEmoji[] = [];

/** Display names for the `group`s used above, in the order they appear in the picker */
export const CUSTOM_EMOJI_GROUPS: { group: string, name: string }[] = [];
