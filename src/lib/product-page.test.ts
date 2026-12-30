import { describe, expect, it } from 'vitest';
import { parseProductPage } from './product-page';
import { normaliseProductUrl, productPrice, readPrice } from './product-link';

const page = (head: string, body = '') => `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;
const ld = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;

describe('parseProductPage', () => {
  it('reads a Schema.org Product with a brand object and an offer', () => {
    const html = page('<meta property="og:site_name" content="SSENSE"><title>Wool Coat | SSENSE</title>', ld({
      '@context': 'https://schema.org', '@type': 'Product', name: 'Black Wool Coat',
      brand: { '@type': 'Brand', name: 'Acne Studios' }, image: ['https://img.example/coat-1.jpg', 'https://img.example/coat-2.jpg'],
      offers: { '@type': 'Offer', price: '1290.00', priceCurrency: 'usd' },
    }));
    expect(parseProductPage(html, 'https://www.ssense.com/en-us/women/product/acne-studios/black-wool-coat/1')).toEqual({
      url: 'https://www.ssense.com/en-us/women/product/acne-studios/black-wool-coat/1',
      name: 'Black Wool Coat', brand: 'Acne Studios', price: 1290, currency: 'USD', image: 'https://img.example/coat-1.jpg', site: 'SSENSE',
    });
  });

  it('finds the product inside an @graph and prices a ProductGroup from its variants', () => {
    const html = page('', ld({ '@graph': [{ '@type': 'WebPage', name: 'Shop' }, {
      '@type': ['ProductGroup'], name: 'Satin slip dress', brand: 'Zara', image: { '@type': 'ImageObject', url: '/img/dress.jpg' },
      hasVariant: [{ '@type': 'Product', offers: { '@type': 'Offer', price: 59.9, priceCurrency: 'EUR' } }],
    }] }));
    expect(parseProductPage(html, 'https://www.zara.com/es/en/dress-p1.html')).toMatchObject({
      name: 'Satin slip dress', brand: 'Zara', price: 59.9, currency: 'EUR', image: 'https://www.zara.com/img/dress.jpg', site: 'zara.com',
    });
  });

  it('falls back to Open Graph product tags, trimming the store and brand off the title', () => {
    const html = page([
      '<meta property="og:site_name" content="Grailed">', '<meta property="og:title" content="Maison Margiela Tabi Boots | Grailed">',
      '<meta property="og:image" content="http://cdn.grailed.example/tabi.jpg">', '<meta property="product:brand" content="Maison Margiela">',
      '<meta property="product:price:amount" content="1.290,00">', '<meta property="product:price:currency" content="EUR">',
    ].join(''));
    expect(parseProductPage(html, 'https://www.grailed.com/listings/1')).toMatchObject({
      name: 'Tabi Boots', brand: 'Maison Margiela', price: 1290, currency: 'EUR', image: 'https://cdn.grailed.example/tabi.jpg', site: 'Grailed',
    });
  });

  it('leaves what the page doesn’t say empty, and survives broken JSON-LD', () => {
    const html = page('<title>Just a page</title><script type="application/ld+json">{not json</script>');
    expect(parseProductPage(html, 'https://shop.example.com/x')).toEqual({ url: 'https://shop.example.com/x', name: 'Just a page', brand: '', price: null, currency: '', image: '', site: 'shop.example.com' });
  });
});

describe('readPrice', () => {
  it('reads common price spellings', () => {
    expect(readPrice('$1,290')).toBe(1290);
    expect(readPrice('1.290,00')).toBe(1290);
    expect(readPrice('1290.0')).toBe(1290);
    expect(readPrice('59,9')).toBe(59.9);
    expect(readPrice(450)).toBe(450);
    expect(readPrice('free')).toBeNull();
    expect(readPrice(0)).toBeNull();
  });
});

describe('normaliseProductUrl', () => {
  it('adds https to a bare address and refuses things that are not links', () => {
    expect(normaliseProductUrl(' farfetch.com/shopping/item-1.aspx ')).toBe('https://farfetch.com/shopping/item-1.aspx');
    expect(normaliseProductUrl('https://www.net-a-porter.com/en-us/shop/product/1')).toBe('https://www.net-a-porter.com/en-us/shop/product/1');
    expect(normaliseProductUrl('black coat')).toBeNull();
    expect(normaliseProductUrl('javascript:alert(1)')).toBeNull();
    expect(normaliseProductUrl('localhost')).toBeNull();
  });
});

describe('productPrice', () => {
  it('formats with the currency when known', () => {
    expect(productPrice({ price: 1290, currency: 'USD' })).toBe('$1,290');
    expect(productPrice({ price: 59.9, currency: 'EUR' })).toBe('€59.90');
    expect(productPrice({ price: null, currency: '' })).toBe('');
  });
});
