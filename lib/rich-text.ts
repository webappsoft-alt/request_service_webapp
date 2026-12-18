/**
 * The one HTML policy for rich text rendered with dangerouslySetInnerHTML (blog articles, Pro job
 * activity). Allowlist, not script stripping: only editor formatting (headings, bold/italic, links,
 * lists, images with captions/width, block quotes, tables) survives. Event handlers,
 * <script>/<style>/<iframe>, javascript:/data: links and unknown tags or attributes are removed.
 * Runs on the server (blog) and in the browser (job activity). The API stores blog HTML with the same
 * policy (request-service-backend src/utils/richText.js); keep the two lists in step.
 */
import sanitizeHtml from "sanitize-html";

const CSS_LENGTH = /^(?:\d{1,4}(?:\.\d{1,2})?(?:px|%|em|rem)|auto)$/i;

export const RICH_TEXT_POLICY: sanitizeHtml.IOptions = {
  allowedTags: [
    "h1", "h2", "h3", "h4", "h5", "h6", "p", "br", "hr", "blockquote", "pre", "code",
    "strong", "b", "em", "i", "u", "s", "sub", "sup", "mark", "span", "div",
    "ul", "ol", "li", "a", "img", "figure", "figcaption", "picture", "source",
    "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "colgroup", "col",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel", "name"],
    img: ["src", "srcset", "sizes", "alt", "title", "width", "height", "loading", "style"],
    source: ["srcset", "sizes", "type", "media"],
    figure: ["style"],
    th: ["colspan", "rowspan", "scope"],
    td: ["colspan", "rowspan"],
    col: ["span"],
    ol: ["start", "reversed", "type"],
    "*": ["class"],
  },
  allowedClasses: {
    "*": [/^image(?:[-_][a-z0-9-]+)*$/, "table", "text-tiny", "text-small", "text-big", "text-huge", /^marker-[a-z]+$/, /^pen-[a-z]+$/],
  },
  allowedStyles: {
    img: { width: [CSS_LENGTH], height: [CSS_LENGTH] },
    figure: { width: [CSS_LENGTH] },
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  // Inline images pasted into the editor; an image source never runs script.
  allowedSchemesByTag: { img: ["http", "https", "data"], source: ["http", "https"] },
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  // New tabs never get a handle on this page.
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: attribs.target === "_blank" ? { ...attribs, rel: "noopener noreferrer" } : attribs,
    }),
  },
};

export function sanitizeRichText(html: string | null | undefined): string {
  if (html == null) return "";
  return sanitizeHtml(String(html), RICH_TEXT_POLICY);
}
