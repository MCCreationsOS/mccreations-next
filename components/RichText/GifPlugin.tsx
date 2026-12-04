import { useEffect, useRef, useState, type JSX } from 'react';
import { LexicalEditor } from 'lexical';
import { useTranslations } from 'next-intl';
import { ImagePlay, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { registerGifShare } from '@/app/api/gifs';
import { Gif, useGifs } from '@/app/api/hooks/gifs';
import { INSERT_IMAGE_COMMAND } from './ImagePlugin';

/** Wait for the user to stop typing before searching (KLIPY test keys allow 100 requests an hour) */
function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

/**
 * Toolbar control for GIFs from KLIPY: trending GIFs when the box is empty, search results as you type.
 * Picking one inserts it as an image, loaded straight from KLIPY's CDN.
 *
 * KLIPY's attribution rules require the "Search KLIPY" placeholder and showing results in the order
 * they're returned, so the grid keeps that order.
 */
export function InsertGifButton({ activeEditor }: { activeEditor: LexicalEditor }): JSX.Element {
  const t = useTranslations('Components.RichText');
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounced(query, 400);
  const { gifs, hasMore, loadMore, isLoading, isLoadingMore, error } = useGifs(debouncedQuery, open);

  // Load the next page when the bottom of the grid scrolls into view. The sentinel is held in state
  // (a callback ref) because it's remounted whenever the results are replaced by the loading spinner.
  const scrollBox = useRef<HTMLDivElement>(null);
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);
  const loadMoreRef = useRef(loadMore);
  loadMoreRef.current = loadMore;
  useEffect(() => {
    if (!sentinel || !hasMore || isLoadingMore) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) loadMoreRef.current();
    }, { root: scrollBox.current, rootMargin: '100px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [sentinel, hasMore, isLoadingMore]);

  const insert = (gif: Gif) => {
    const media = gif.file.md.webp ?? gif.file.md.gif;
    activeEditor.dispatchCommand(INSERT_IMAGE_COMMAND, { src: media.url, altText: gif.title });
    registerGifShare(gif.slug, debouncedQuery);
    setOpen(false);
    setQuery('');
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="p-2 m-0 cursor-pointer hover:bg-white/10" type="button" aria-label={t('Toolbar.gif')} title={t('Toolbar.gif')}>
          <ImagePlay className="w-4 h-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-3 flex flex-col gap-2">
        {/* KLIPY requires its "Powered by KLIPY" logo next to the search box */}
        <div className="relative">
          <Input type="search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Gifs.search')} aria-label={t('Gifs.search')} className="pr-28" />
          <img src="/klipy_search.svg" alt={t('Gifs.powered_by')} className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-auto pointer-events-none select-none" />
        </div>
        <div ref={scrollBox} className="h-72 overflow-y-auto">
          {isLoading ? (
            <div className="h-full grid place-items-center"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
          ) : error ? (
            <p className="text-sm text-muted-foreground text-center py-8">{t('Gifs.error')}</p>
          ) : gifs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">{t('Gifs.empty')}</p>
          ) : (
            <div className="grid grid-cols-3 gap-1">
              {gifs.map((gif) => {
                const preview = gif.file.sm.webp ?? gif.file.sm.gif;
                return (
                  <button key={gif.id} type="button" onClick={() => insert(gif)} title={gif.title}
                    className="relative aspect-square bg-black/30 cursor-pointer overflow-hidden border-2 border-transparent hover:border-primary focus-visible:border-primary outline-none"
                    style={gif.blur_preview ? { backgroundImage: `url(${gif.blur_preview})`, backgroundSize: 'cover' } : undefined}>
                    <img src={preview.url} alt={gif.title} loading="lazy" className="w-full h-full object-cover" />
                  </button>
                );
              })}
              <div ref={setSentinel} className="col-span-3 flex justify-center py-2">
                {isLoadingMore && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
              </div>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
