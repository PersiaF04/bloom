/** PNG export for the share card: rasterize, download, copy to clipboard. */
export type Rasterize = (el: HTMLElement, width: number, height: number) => Promise<Blob | null>

export class ExportError extends Error {
  constructor(message: string, readonly reason: 'render' | 'unsupported') {
    super(message)
    this.name = 'ExportError'
  }
}

/** Copies computed styles inline so the SVG snapshot renders without page stylesheets. */
function inlineClone(src: Element): Element {
  const clone = src.cloneNode(false) as Element
  if (clone instanceof HTMLElement || clone instanceof SVGElement) {
    const cs = getComputedStyle(src)
    for (const prop of Array.from(cs)) clone.style.setProperty(prop, cs.getPropertyValue(prop))
  }
  src.childNodes.forEach((child) =>
    clone.appendChild(child instanceof Element ? inlineClone(child) : child.cloneNode(true)),
  )
  return clone
}

/** SVG foreignObject rasterizer; sizes from scroll dimensions so viewport clipping never crops. */
export const foreignObjectRasterize: Rasterize = async (el, width, height) => {
  const clone = inlineClone(el) as HTMLElement
  clone.style.setProperty('margin', '0')
  clone.style.setProperty('transform', 'none')
  const xhtml = new XMLSerializer().serializeToString(clone)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${xhtml}</foreignObject></svg>`
  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await img.decode()
  const scale = Math.max(1, Math.min(window.devicePixelRatio || 1, 3))
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.ceil(height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.scale(scale, scale)
  ctx.drawImage(img, 0, 0)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}

/** Renders the entire (possibly offscreen) card element to a PNG blob. */
export async function renderGardenPng(card: HTMLElement, rasterize: Rasterize = foreignObjectRasterize): Promise<Blob> {
  const width = Math.max(card.scrollWidth, card.offsetWidth)
  const height = Math.max(card.scrollHeight, card.offsetHeight)
  const blob = await rasterize(card, width, height).catch((cause: unknown) => {
    throw new ExportError(`Could not render the garden image: ${String(cause)}`, 'render')
  })
  if (!blob || blob.type !== 'image/png' || blob.size === 0)
    throw new ExportError('Rendering did not produce a PNG image', 'render')
  return blob
}

/** Triggers a browser download and always revokes the object URL afterwards. */
export function downloadPng(blob: Blob, filename = 'bloom-garden.png'): void {
  const url = URL.createObjectURL(blob)
  try {
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}

export function canCopyPng(): boolean {
  return typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function'
}

/** Copies the PNG to the clipboard; throws ExportError('unsupported') so the UI can offer Download instead. */
export async function copyPng(blob: Blob): Promise<void> {
  if (!canCopyPng()) throw new ExportError('Copying images is not supported in this browser — use Download instead', 'unsupported')
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
}
