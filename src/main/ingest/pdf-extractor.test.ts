import { PDFDocument, StandardFonts } from 'pdf-lib'
import { describe, expect, it, vi } from 'vitest'
import { PdfExtractor, type PdfOcr } from './pdf-extractor.js'

// Build a real PDF in memory (round-trip TDD: written by pdf-lib, read by pdfjs).
async function makePdf(text: string): Promise<Buffer> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  doc.addPage().drawText(text, { x: 50, y: 700, size: 16, font })
  return Buffer.from(await doc.save())
}

describe('PdfExtractor', () => {
  it('extracts the text layer of a born-digital PDF (no OCR, no LLM)', async () => {
    const ocr: PdfOcr = { ocrPages: vi.fn() }
    const result = await new PdfExtractor({ ocr }).extract(
      await makePdf('Quarterly report: revenue grew twelve percent.'),
    )
    expect(result.text).toContain('Quarterly report')
    expect(result.text).toContain('revenue grew twelve percent')
    expect(result.method).toBeUndefined() // defaults to 'pdf' at the registry
    expect(ocr.ocrPages).not.toHaveBeenCalled()
  })

  it('falls back to OCR when the text layer is too thin (scanned PDF)', async () => {
    const ocr: PdfOcr = { ocrPages: vi.fn(async () => ['Scanned letter text.']) }
    // A huge threshold forces the "looks scanned" branch on a real PDF.
    const result = await new PdfExtractor({ ocr, minChars: 100_000 }).extract(await makePdf('hi'))
    expect(ocr.ocrPages).toHaveBeenCalledOnce()
    expect(result.text).toBe('Scanned letter text.')
    expect(result.method).toBe('pdf+ocr')
    expect(result.warnings?.[0]).toMatch(/OCR/)
  })

  it('warns (no crash) on a scan when OCR is disabled', async () => {
    const result = await new PdfExtractor({ minChars: 100_000 }).extract(await makePdf('hi'))
    expect(result.method).toBeUndefined()
    expect(result.warnings?.[0]).toMatch(/scan|OCR/)
  })
})
