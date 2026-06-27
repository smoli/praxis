import { PDFDocument, StandardFonts } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { PdfExtractor } from './pdf-extractor.js'

// Build a real PDF in memory (round-trip TDD: written by pdf-lib, read by pdfjs).
async function makePdf(text: string): Promise<Buffer> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  doc.addPage().drawText(text, { x: 50, y: 700, size: 16, font })
  return Buffer.from(await doc.save())
}

describe('PdfExtractor', () => {
  it('extracts text content from a PDF (no LLM)', async () => {
    const md = await new PdfExtractor().extract(
      await makePdf('Quarterly report: revenue grew twelve percent.'),
    )
    expect(md).toContain('Quarterly report')
    expect(md).toContain('revenue grew twelve percent')
  })
})
