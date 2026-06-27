import TurndownService from 'turndown'

// Shared HTML -> Markdown conversion (used by the HTML and DOCX extractors).
const turndown = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
})

export function htmlToMarkdown(html: string): string {
  return turndown.turndown(html)
}
