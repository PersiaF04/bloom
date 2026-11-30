import { readFileSync, existsSync } from 'node:fs'
import { describe, it, expect } from 'vitest'

const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))

describe('manifest', () => {
  it('is installable: name, start_url, standalone display', () => {
    expect(m.name).toBe('Bloom'); expect(m.start_url).toBe('/'); expect(m.display).toBe('standalone')
  })
  it('has 192, 512 and maskable icons that exist', () => {
    const by = (s: string, p?: string) => m.icons.find((i: { sizes: string; purpose?: string }) => i.sizes === s && i.purpose === p)
    expect(by('192x192')).toBeTruthy(); expect(by('512x512')).toBeTruthy(); expect(by('512x512', 'maskable')).toBeTruthy()
    for (const i of m.icons) expect(existsSync('public' + i.src)).toBe(true)
  })
  it('self-hosts fonts and no longer references Google Fonts', () => {
    expect(readFileSync('index.html', 'utf8')).not.toMatch(/fonts\.(googleapis|gstatic)/)
    expect(existsSync('public/fonts/rubik-400.ttf')).toBe(true)
  })
})
