import { describe, expect, it, vi } from 'vitest'
import { TesseractPdfOcr } from './tesseract-pdf-ocr.js'

describe('TesseractPdfOcr', () => {
  it('rasterizes then recognizes each page, returning trimmed text per page', async () => {
    const rasterize = vi.fn(async () => [Buffer.from('png-1'), Buffer.from('png-2')])
    const recognize = vi.fn(async (png: Buffer) => `  text:${png.toString()}  `)

    const pages = await new TesseractPdfOcr({ rasterize, recognize }).ocrPages(Buffer.from('pdf'))

    expect(rasterize).toHaveBeenCalledOnce()
    expect(recognize).toHaveBeenCalledTimes(2)
    expect(pages).toEqual(['text:png-1', 'text:png-2'])
  })

  it('returns an empty list for a PDF with no pages', async () => {
    const ocr = new TesseractPdfOcr({ rasterize: async () => [], recognize: vi.fn() })
    expect(await ocr.ocrPages(Buffer.from('pdf'))).toEqual([])
  })
})
