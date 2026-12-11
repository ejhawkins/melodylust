// A store page's HTML → the product it shows: name, brand, price and lead photo. Schema.org JSON-LD wins,
// then the Open Graph product tags, then the plain share card. Fields a page doesn't state come back empty,
// never guessed. Pure (no network), so it is unit-tested against saved page snippets.
import { parseHTML } from 'linkedom';
import { parseLinkPreview } from './link-preview';
import { readPrice, type ProductLink } from './product-link';

const clip = (value: unknown, n: number) => (typeof value === 'string' ? value : '').replace(/\s+/g, ' ').trim().slice(0, n);

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const typesOf = (node: Json) => [node['@type']].flat().map(type => String(type).toLowerCase());

/** Every object in the page's JSON-LD blocks, @graph and nested arrays flattened. */
function jsonLdNodes(document: Document): Json[] {
  const nodes: Json[] = [];
  const walk = (value: unknown) => {
    if (Array.isArray(value)) { value.forEach(walk); return; }
    if (!isObject(value)) return;
    nodes.push(value);
    if (value['@graph']) walk(value['@graph']);
  };
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    try { walk(JSON.parse(script.textContent ?? '')); } catch { /* a broken block is skipped */ }
  }
  return nodes;
}

function offerPrice(offers: unknown): { price: number | null; currency: string } {
  for (const offer of [offers].flat()) {
    if (!isObject(offer)) continue;
    const spec = isObject(offer['priceSpecification']) ? offer['priceSpecification'] : {};
    const price = readPrice(offer['price'] ?? offer['lowPrice'] ?? spec['price']);
    if (price !== null) return { price, currency: clip(offer['priceCurrency'] ?? spec['priceCurrency'], 3).toUpperCase() };
  }
  return { price: null, currency: '' };
}

const firstImage = (value: unknown): string => {
  for (const image of [value].flat()) {
    if (typeof image === 'string' && image.trim()) return image;
    if (isObject(image) && typeof image['url'] === 'string') return image['url'];
    if (isObject(image) && typeof image['contentUrl'] === 'string') return image['contentUrl'];
  }
  return '';
};

/** The image as an absolute https address, or "" (an http photo would be blocked on the https site). */
function httpsImage(src: string, pageUrl: string) {
  if (!src) return '';
  try {
    const url = new URL(src.trim(), pageUrl);
    if (url.protocol === 'http:') url.protocol = 'https:';
    return url.protocol === 'https:' ? url.href.slice(0, 1000) : '';
  } catch { return ''; }
}

/** A store page's HTML → its product. Fields the page doesn't state come back empty, never guessed. */
export function parseProductPage(html: string, pageUrl: string): ProductLink {
  const { document } = parseHTML(html);
  const meta = (...keys: string[]) => {
    for (const key of keys) {
      const content = document.querySelector(`meta[property="${key}"], meta[name="${key}"], meta[itemprop="${key}"]`)?.getAttribute('content');
      if (content?.trim()) return content;
    }
    return '';
  };
  const card = parseLinkPreview(html, pageUrl);
  const product = jsonLdNodes(document).find(node => typesOf(node).some(type => type === 'product' || type === 'productgroup' || type === 'individualproduct'));
  const brandValue = product?.['brand'];
  const ldBrand = isObject(brandValue) ? brandValue['name'] : Array.isArray(brandValue) ? (isObject(brandValue[0]) ? brandValue[0]['name'] : brandValue[0]) : brandValue;
  // A ProductGroup prices its variants rather than itself.
  const variantOffers = [product?.['hasVariant']].flat().flatMap(variant => (isObject(variant) ? [variant['offers']].flat() : []));
  const ld = product ? offerPrice(product['offers'] ?? variantOffers) : { price: null, currency: '' };
  const tagPrice = readPrice(meta('product:price:amount', 'og:price:amount', 'price'));
  const price = ld.price ?? tagPrice;
  const currency = (ld.price !== null ? ld.currency : clip(meta('product:price:currency', 'og:price:currency', 'priceCurrency'), 3)).toUpperCase();
  const brand = clip(ldBrand, 80) || clip(meta('product:brand', 'og:brand', 'brand'), 80);
  // A share title often carries the store ("Wool coat | SSENSE") or the brand ("Acne Studios - Wool coat"); trim those off.
  // (Only the share title: a JSON-LD name is the product's own, colour and all.)
  let name = clip(product?.['name'], 200);
  if (!name) name = card.title.replace(new RegExp(`\\s*[|–—-]\\s*${escape(card.site)}\\s*$`, 'i'), '').replace(/\s*\|\s*[^|]{2,40}$/, '').trim();
  if (brand && name.toLowerCase().startsWith(`${brand.toLowerCase()} `)) name = name.slice(brand.length).replace(/^[\s|–—:-]+/, '').trim() || name;
  return {
    url: pageUrl,
    name: clip(name, 200),
    brand,
    price,
    currency: price === null ? '' : /^[A-Z]{3}$/.test(currency) ? currency : '',
    image: httpsImage(firstImage(product?.['image']), pageUrl) || card.image,
    site: card.site,
  };
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

