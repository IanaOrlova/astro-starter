// Rich text (Portable Text — the format of Sanity's rich text field) → HTML with the project's text style classes.
// Used for long texts such as the privacy policy: with Sanity the client edits them in the Studio,
// without a CMS (and as the design default) they are written in src/data with the builders below.
import { toHTML, uriLooksSafe, escapeHTML } from '@portabletext/to-html';

export interface PortableTextSpan {
  _type: 'span';
  _key: string;
  text: string;
  marks?: string[];
}

export interface PortableTextBlock {
  _type: 'block';
  _key: string;
  style?: 'normal' | 'h2' | 'h3';
  listItem?: 'bullet' | 'number';
  level?: number;
  markDefs?: { _key: string; _type: string; href?: string }[];
  children: PortableTextSpan[];
}

// --- Builders for texts written in code (src/data) -------------------------------
let keyIndex = 0;
const key = () => `pt${(++keyIndex).toString(36)}`;
const block = (text: string, extra: Partial<PortableTextBlock> = {}): PortableTextBlock => ({
  _type: 'block',
  _key: key(),
  style: 'normal',
  markDefs: [],
  children: [{ _type: 'span', _key: key(), text, marks: [] }],
  ...extra,
});

export const pt = {
  h2: (text: string) => block(text, { style: 'h2' }),
  h3: (text: string) => block(text, { style: 'h3' }),
  p: (text: string) => block(text),
  /** A bulleted list: one block per item */
  ul: (items: string[]) => items.map((text) => block(text, { listItem: 'bullet', level: 1 })),
};

// --- Rendering -------------------------------------------------------------------
/** HTML of the blocks: headings and paragraphs get the text style classes; external links open in a new tab */
export function portableTextToHtml(blocks: PortableTextBlock[] = []): string {
  return toHTML(blocks, {
    components: {
      block: {
        normal: ({ children }) => `<p class="body-md">${children}</p>`,
        h2: ({ children }) => `<h2 class="title-h4">${children}</h2>`,
        h3: ({ children }) => `<h3 class="title-h5">${children}</h3>`,
      },
      list: {
        bullet: ({ children }) => `<ul class="body-md">${children}</ul>`,
        number: ({ children }) => `<ol class="body-md">${children}</ol>`,
      },
      marks: {
        link: ({ children, value }) => {
          const href = String(value?.href ?? '');
          if (!uriLooksSafe(href)) return children;
          const external = /^https?:\/\//.test(href);
          return `<a href="${escapeHTML(href)}"${
            external ? ' target="_blank" rel="nofollow noreferrer noopener"' : ''
          }>${children}</a>`;
        },
      },
    },
  });
}
