import { useRef, useState } from 'react';
import { ArrowUpRight, Check, Link2, LoaderCircle, Undo2 } from 'lucide-react';
import { extractProductFromUrl, type ProductLinkResult } from '@/lib/product-link.functions';
import { normaliseProductUrl, productPrice, type ProductLink } from '@/lib/product-link';
import { shortName } from '@/lib/want-posters';
import { addWish, removeWish, useWishlist } from '@/lib/wishlist';
import { Button } from './ui/button';

type State =
  | { step: 'idle' }
  | { step: 'reading'; host: string }
  | { step: 'added'; product: ProductLink; wishId: string | null; already: boolean }
  | { step: 'finish'; product: ProductLink; message: string }
  | { step: 'error'; message: string };

const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

/** A name to start from when the store wouldn't share its page: the link's last wordy segment, "black-wool-coat" → "Black wool coat". */
export function nameFromLink(url: string) {
  try {
    const words = new URL(url).pathname.split('/').map(part => decodeURIComponent(part).replace(/\.(html?|aspx?|php)$/i, ''))
      .filter(part => /[a-z]{3}/i.test(part) && !/^(shop|shopping|product|products|p|item|items|en|us|en-us|women|men|womens|mens|listings?)$/i.test(part))
      .at(-1)?.replace(/-?(item-)?\d{4,}.*$/i, '').split(/[-_+]+/).filter(Boolean) ?? [];
    const name = words.join(' ').trim();
    return name ? name[0]!.toUpperCase() + name.slice(1, 120) : '';
  } catch { return ''; }
}

const wishFor = (product: ProductLink) => ({
  kind: 'piece' as const, name: product.name, detail: [product.brand, productPrice(product)].filter(Boolean).join(' · '),
  link: product.url, note: '', from: `Pasted link · ${product.site}`, ...(product.image ? { image: product.image } : {}),
});

const announce = (state: State) => state.step === 'reading' ? `Reading ${state.host}` : state.step === 'error' ? state.message
  : state.step === 'finish' ? state.message : state.step === 'added' ? `${state.product.name} ${state.already ? 'is already on' : 'added to'} your Want List` : '';

/** The added piece as the posters set it: what it's like in light type, what it is in bold. */
function PieceName({ name }: { name: string }) {
  const cut = name.lastIndexOf(' ');
  return <span className="link-short-name">{cut > 0 && `${name.slice(0, cut)} `}<b>{name.slice(cut + 1)}</b></span>;
}

/** Paste a store link, and the piece lands on the Want List: name, brand, price and photo read from the page itself.
 *  `short` is the Editorial Home's one-line version: no photo, and the piece is saved under a short name. */
export function ProductLinkPaste({ short = false }: { short?: boolean } = {}) {
  const [value, setValue] = useState('');
  const [state, setState] = useState<State>({ step: 'idle' });
  const [name, setName] = useState('');
  const [brokenImage, setBrokenImage] = useState(false);
  const wishes = useWishlist();
  const request = useRef(0);

  const commit = (page: ProductLink) => {
    const brief = short ? shortName(page.name, page.brand || hostOf(page.url).split('.')[0]) : page.name;
    // Two different coats from one store can't both be "Wool coat", so the second keeps its full name.
    const taken = wishes.some(w => w.name === brief && w.from === wishFor(page).from && w.link !== page.url);
    const product = { ...page, name: taken ? page.name : brief }, wish = wishFor(product);
    const added = addWish(wish);
    const stored = JSON.parse(window.localStorage.getItem('ml-wishlist') ?? '[]') as { id: string; kind: string; name: string; from?: string }[];
    const already = !added && stored.some(item => item.kind === 'piece' && item.name === wish.name && item.from === wish.from);
    if (!added && !already) { setState({ step: 'error', message: 'Your device storage is full. Remove a few saved pieces, then try again.' }); return; }
    const match = [...stored].reverse().find(item => item.kind === 'piece' && item.name === wish.name && item.from === wish.from);
    setState({ step: 'added', product, wishId: added ? match?.id ?? null : null, already });
    setValue('');
  };

  const read = async (raw: string) => {
    const url = normaliseProductUrl(raw);
    if (!url) { setState({ step: 'error', message: 'Paste a full store link, like https://www.ssense.com/…' }); return; }
    const ticket = ++request.current; // a newer paste replaces this one's answer
    setBrokenImage(false);
    setState({ step: 'reading', host: hostOf(url) });
    let result: ProductLinkResult;
    try { result = await extractProductFromUrl({ data: { url } }); }
    catch { result = { status: 'blocked', product: null, message: 'That page could not be read. You can still add it by hand.' }; }
    if (ticket !== request.current) return;
    if (result.status === 'ok') { commit(result.product); return; }
    if (result.status === 'partial' || result.status === 'blocked') {
      const product: ProductLink = result.product ?? { url, name: '', brand: '', price: null, currency: '', image: '', site: hostOf(url) };
      setName(product.name || nameFromLink(url));
      setState({ step: 'finish', product, message: result.message });
      return;
    }
    setState({ step: 'error', message: result.message });
  };

  const live = state.step === 'added' && state.wishId ? wishes.some(item => item.id === state.wishId) : true;
  const product = state.step === 'added' || state.step === 'finish' ? state.product : null;

  if (short) return <section className="link-paste link-paste--short" aria-label="Paste a product link" aria-busy={state.step === 'reading'}>
    <form className="wp-say" onSubmit={event => { event.preventDefault(); void read(value); }}>
      <i aria-hidden="true">I found</i>
      <input type="url" inputMode="url" autoComplete="off" spellCheck={false} aria-label="Product link" placeholder="paste a store link…" value={value}
        onChange={event => setValue(event.target.value)}
        onPaste={event => { const text = event.clipboardData.getData('text'); if (normaliseProductUrl(text)) { event.preventDefault(); setValue(text.trim()); void read(text); } }} />
      <Button type="submit" variant="edInk" size="cta" className="wp-btn" disabled={state.step === 'reading'}><span className="eh-mix"><i>{state.step === 'reading' ? 'Reading' : 'Add'}</i> <b>It</b></span></Button>
    </form>
    <p className="sr-only" role="status">{announce(state)}</p>
    {state.step === 'error' && <p className="link-short-line">{state.message}</p>}
    {state.step === 'added' && product && <p className="link-short-line"><PieceName name={product.name} />
      <span>{live ? state.already ? 'Already on your Want List' : 'On your Want List' : 'Removed'}</span>
      {state.wishId && live && <Button variant="deskLink" size="none" onClick={() => removeWish(state.wishId!)}>Undo</Button>}</p>}
    {state.step === 'finish' && product && <form className="wp-say link-short-finish" onSubmit={event => { event.preventDefault(); if (name.trim()) commit({ ...product, name: name.trim() }); }}>
      <i aria-hidden="true">It’s a</i>
      <input aria-label="Name of the piece" aria-describedby="link-short-why" value={name} maxLength={200} required onChange={event => setName(event.target.value)} placeholder="black wool coat" />
      <Button type="submit" variant="edInk" size="cta" className="wp-btn"><span className="eh-mix"><i>Add</i> <b>It</b></span></Button>
      <p id="link-short-why">{state.message}</p>
    </form>}
  </section>;

  return <section className="link-paste" aria-labelledby="link-paste-title" aria-busy={state.step === 'reading'}>
    <div className="link-paste-head">
      <h4 id="link-paste-title"><Link2 aria-hidden="true" />Paste a product link</h4>
      <p>From any store: Farfetch, SSENSE, Net-a-Porter, Zara, Acne Studios, Grailed… We read the name, brand, price and photo from the page.</p>
    </div>
    <form className="link-paste-form" onSubmit={event => { event.preventDefault(); void read(value); }}>
      <label className="sr-only" htmlFor="link-paste-url">Product link</label>
      <input id="link-paste-url" type="url" inputMode="url" autoComplete="off" spellCheck={false} placeholder="https://" value={value}
        onChange={event => setValue(event.target.value)}
        onPaste={event => { const text = event.clipboardData.getData('text'); if (normaliseProductUrl(text)) { event.preventDefault(); setValue(text.trim()); void read(text); } }} />
      <button type="submit" disabled={state.step === 'reading' || !value.trim()}>
        {state.step === 'reading' ? <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" /> : <ArrowUpRight aria-hidden="true" />}
        {state.step === 'reading' ? 'Reading' : 'Add'}
      </button>
    </form>

    <p className="sr-only" role="status">{announce(state)}</p>
    <div className="link-paste-result">
      {state.step === 'reading' && <article className="link-card link-card--skeleton" aria-label={`Reading ${state.host}`}>
        <span className="link-card-photo" /><div><span className="link-card-line" /><span className="link-card-line link-card-line--wide" /><span className="link-card-line" /><p className="link-card-hint">Reading {state.host}…</p></div>
      </article>}

      {state.step === 'error' && <p className="link-paste-message">{state.message}</p>}

      {product && <article className="link-card" data-added={state.step === 'added' && live}>
        <a className="link-card-photo" href={product.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${product.name || 'this piece'} on ${product.site}`}>
          {product.image && !brokenImage ? <img src={product.image} alt={[product.brand, product.name].filter(Boolean).join(' ') || `Product from ${product.site}`} width={320} height={400} referrerPolicy="no-referrer" onError={() => setBrokenImage(true)} />
            : <span className="link-card-initial" aria-hidden="true">{(product.brand || product.site).slice(0, 1).toUpperCase()}</span>}
        </a>
        <div className="link-card-body">
          {product.site.toLowerCase() !== product.brand.toLowerCase() && <span className="link-card-site">{product.site}</span>}
          {product.brand && <span className="link-card-brand">{product.brand}</span>}
          {state.step === 'added'
            ? <>
              <h5 className="link-card-name">{product.name}</h5>
              {productPrice(product) && <span className="link-card-price">{productPrice(product)}</span>}
              <div className="link-card-actions">
                {live ? <span className="link-card-saved"><Check aria-hidden="true" />{state.already ? 'Already on your Want List' : 'In your Want List'}</span>
                  : <span className="link-card-removed">Removed</span>}
                {state.wishId && live && <button type="button" className="link-card-undo" onClick={() => removeWish(state.wishId!)}><Undo2 aria-hidden="true" />Undo</button>}
              </div>
            </>
            : <form className="link-card-finish" onSubmit={event => { event.preventDefault(); if (name.trim()) commit({ ...product, name: name.trim() }); }}>
              <p className="link-paste-message">{state.step === 'finish' && state.message}</p>
              <label htmlFor="link-paste-name">Name of the piece</label>
              <input id="link-paste-name" value={name} maxLength={200} required onChange={event => setName(event.target.value)} placeholder="e.g. Black wool coat" />
              <button type="submit" disabled={!name.trim()}><Check aria-hidden="true" />Add to Want List</button>
            </form>}
        </div>
      </article>}
    </div>
  </section>;
}
