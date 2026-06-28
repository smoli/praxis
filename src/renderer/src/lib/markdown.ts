import DOMPurify from 'dompurify'
import { marked } from 'marked'

/**
 * Render Markdown to **sanitized** HTML for display. Assistant replies (and the
 * documents they quote) are untrusted, so the output is run through DOMPurify
 * before it reaches `v-html`.
 */
export function renderMarkdown(markdown: string): string {
  return DOMPurify.sanitize(marked.parse(markdown, { async: false }))
}
