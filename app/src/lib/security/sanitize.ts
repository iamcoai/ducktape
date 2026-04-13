/**
 * HTML sanitization for user-generated content.
 *
 * Strips dangerous tags (script, iframe, object, embed, style, on* handlers)
 * while preserving safe HTML/Markdown. Code blocks and inline code spans are
 * preserved verbatim so sanitizer does not escape their contents.
 *
 * Ported from proven open-source reference (bluemonday UGC policy pattern).
 */
import sanitizeHtml from 'sanitize-html';

// Fenced code blocks (``` or ~~~ with optional language tag)
const fencedCodeBlock = /^(```|~~~)[^\n]*\n[\s\S]*?\n(```|~~~)[ \t]*$/gm;

// Inline code spans (triple, double, single backticks)
const inlineCode = /```[^`]+```|``[^`]+``|`[^`]+`/g;

// Only allow http(s) URLs in data-href (blocks javascript:, data:, etc.)
const httpUrl = /^https?:\/\//;

/**
 * Sanitize user-provided HTML/Markdown content.
 * Strips script, iframe, object, embed, style, on* handlers.
 * Preserves code blocks verbatim.
 */
export function sanitizeContent(input: string): string {
  // 1. Extract fenced code blocks with unique placeholders
  const blocks: string[] = [];
  let result = input.replace(fencedCodeBlock, (match) => {
    const idx = blocks.length;
    blocks.push(match);
    return `\x00CODEBLOCK_${idx}\x00`;
  });

  // 2. Extract inline code spans
  const inlines: string[] = [];
  result = result.replace(inlineCode, (match) => {
    const idx = inlines.length;
    inlines.push(match);
    return `\x00INLINE_${idx}\x00`;
  });

  // 3. Sanitize non-code portions
  result = sanitizeHtml(result, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat([
      'img', 'div', 'span', 'pre', 'code', 'details', 'summary',
      'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'hr', 'br', 'del', 'ins', 'sup', 'sub',
    ]),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      div: ['class', 'data-type', 'data-filename', 'data-href'],
      span: ['class'],
      code: ['class'],
      pre: ['class'],
      img: ['src', 'alt', 'title', 'width', 'height'],
      a: ['href', 'title', 'rel', 'target'],
      td: ['align'],
      th: ['align'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, rel: 'nofollow noopener' },
      }),
    },
    // Block data-href values that aren't http(s)
    exclusiveFilter: (frame) => {
      if (frame.tag === 'div' && frame.attribs['data-href']) {
        return !httpUrl.test(frame.attribs['data-href']);
      }
      return false;
    },
  });

  // 4. Restore inline code spans, then fenced code blocks
  for (let i = 0; i < inlines.length; i++) {
    result = result.replace(`\x00INLINE_${i}\x00`, inlines[i]);
  }
  for (let i = 0; i < blocks.length; i++) {
    result = result.replace(`\x00CODEBLOCK_${i}\x00`, blocks[i]);
  }

  return result;
}
