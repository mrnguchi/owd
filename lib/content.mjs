import sanitizeHtml from 'sanitize-html';
import source from '../content/catalog.json';

export const { posts, pages } = source;
export const categories = [...source.categories, {
  slug:'amazon-returns', name:'Amazon Returns', parentId:null,
  description:'Compare Amazon customer return lots and review their reported condition.'
}];

export function cleanHtml(html) {
  return sanitizeHtml(html ?? '', {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'figure', 'figcaption', 'details', 'summary'],
    allowedAttributes: { '*': ['id'], details: ['open'], a: ['href'], img: ['src', 'alt', 'width', 'height', 'loading'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    exclusiveFilter: frame => frame.tag === 'img' && !/^\/(?:uploads|brand)\//.test(frame.attribs.src ?? ''),
  });
}

export function plainText(html) {
  return sanitizeHtml(html ?? '', { allowedTags: [], allowedAttributes: {} })
    .replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"')
    .replace(/\s+/g, ' ').trim();
}

