import type { PdfOcr } from './pdf-extractor.js'

export interface TesseractPdfOcrDeps {
  /** Rasterize each PDF page to a PNG buffer (default: pdfjs + @napi-rs/canvas). */
  rasterize?: (pdf: Buffer) => Promise<Buffer[]>
  /** OCR one PNG to text (default: tesseract.js with `languages`). */
  recognize?: (png: Buffer) => Promise<string>
  /** Tesseract languages; default German + English to match the app's locales. */
  languages?: string
  /** Rasterization scale — higher reads better but is slower. */
  scale?: number
}

/**
 * Scanned-PDF OCR via Tesseract — fully local, no cloud. Each page is rasterized
 * then recognized. The extractor persists the result to the Workspace, so OCR
 * runs once at ingest and never again on re-embed (file-as-truth, §12).
 *
 * The heavy deps (tesseract.js, @napi-rs/canvas) are imported lazily so the app
 * only pays for them when a scan is actually encountered; the page loop is behind
 * injectable seams so it can be tested without running real OCR.
 */
export class TesseractPdfOcr implements PdfOcr {
  readonly #rasterize: (pdf: Buffer) => Promise<Buffer[]>
  readonly #recognize: (png: Buffer) => Promise<string>

  constructor(deps: TesseractPdfOcrDeps = {}) {
    const languages = deps.languages ?? 'deu+eng'
    const scale = deps.scale ?? 2
    this.#rasterize = deps.rasterize ?? ((pdf) => rasterizePdf(pdf, scale))
    this.#recognize = deps.recognize ?? ((png) => recognizeWithTesseract(png, languages))
  }

  async ocrPages(pdf: Buffer): Promise<string[]> {
    const pages = await this.#rasterize(pdf)
    const texts: string[] = []
    for (const png of pages) {
      texts.push((await this.#recognize(png)).trim())
    }
    return texts
  }
}

// --- Default engine wiring (untyped library boundaries, exercised at runtime) ---

/** Opaque 2D context handed between canvas and pdfjs. */
type Canvas2D = object

interface OcrCanvas {
  width: number
  height: number
  getContext(type: '2d'): Canvas2D
  toBuffer(mime: 'image/png'): Buffer
}

interface PdfViewport {
  width: number
  height: number
}

interface PdfPage {
  getViewport(opts: { scale: number }): PdfViewport
  render(opts: { canvasContext: Canvas2D; viewport: PdfViewport; canvasFactory: unknown }): {
    promise: Promise<void>
  }
}

interface PdfDoc {
  numPages: number
  getPage(n: number): Promise<PdfPage>
}

async function rasterizePdf(pdf: Buffer, scale: number): Promise<Buffer[]> {
  const { createCanvas } = (await import('@napi-rs/canvas')) as unknown as {
    createCanvas: (w: number, h: number) => OcrCanvas
  }
  const { getDocument } = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as {
    getDocument: (opts: unknown) => { promise: Promise<PdfDoc>; destroy(): Promise<void> }
  }

  // pdfjs needs a canvas factory in Node to allocate offscreen surfaces.
  const canvasFactory = {
    create(width: number, height: number) {
      const canvas = createCanvas(width, height)
      return { canvas, context: canvas.getContext('2d') }
    },
    reset(cc: { canvas: OcrCanvas }, width: number, height: number) {
      cc.canvas.width = width
      cc.canvas.height = height
    },
    destroy(cc: { canvas: OcrCanvas }) {
      cc.canvas.width = 0
      cc.canvas.height = 0
    },
  }

  const loadingTask = getDocument({
    data: new Uint8Array(pdf),
    useSystemFonts: true,
    canvasFactory,
  })
  const doc = await loadingTask.promise

  const pages: Buffer[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const viewport = page.getViewport({ scale })
    const canvas = createCanvas(viewport.width, viewport.height)
    await page.render({ canvasContext: canvas.getContext('2d'), viewport, canvasFactory }).promise
    pages.push(canvas.toBuffer('image/png'))
  }
  await loadingTask.destroy()
  return pages
}

interface TesseractWorker {
  recognize(image: Buffer): Promise<{ data: { text: string } }>
}

// One worker, lazily created and reused across pages and PDFs — it loads the
// traineddata once instead of per call (the convenience `recognize` spins up a
// fresh worker every time). Lives for the app session.
let workerPromise: Promise<TesseractWorker> | undefined

async function recognizeWithTesseract(png: Buffer, languages: string): Promise<string> {
  workerPromise ??= (async () => {
    const { createWorker } = (await import('tesseract.js')) as unknown as {
      createWorker: (langs: string) => Promise<TesseractWorker>
    }
    return createWorker(languages)
  })()
  const worker = await workerPromise
  const { data } = await worker.recognize(png)
  return data.text
}
