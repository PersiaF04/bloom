import { execFileSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';

interface Model {
  elements: { id: string; parent?: string }[];
  relationships: { from: string; to: string; label: string }[];
  views: { id: string; include: string[] }[];
}
const src = 'docs/architecture';
const model = parse(readFileSync(`${src}/architecture.yaml`, 'utf8')) as Model;
const ids = model.elements.map((e) => e.id), run = (dir: string) => execFileSync('node', ['scripts/render-architecture.mjs', '--check', '--dir', dir], { stdio: 'pipe' });

describe('architecture model', () => {
  it('has unique ids and every reference resolves', () => {
    expect(ids.length).toBeGreaterThan(10);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of model.elements) if (e.parent) expect(ids).toContain(e.parent);
    expect(model.views.map((v) => v.id)).toEqual(['context', 'container', 'component']);
    for (const r of model.relationships) { expect(ids).toContain(r.from); expect(ids).toContain(r.to); expect(r.label).toBeTruthy(); }
    for (const v of model.views) for (const id of v.include) expect(ids).toContain(id);
  });
  it('generated outputs are fresh and stale ones are rejected', () => {
    expect(() => run(src)).not.toThrow();
    const tmp = mkdtempSync(join(tmpdir(), 'arch-'));
    cpSync(src, tmp, { recursive: true });
    appendFileSync(join(tmp, 'overview.svg'), '<!-- stale -->');
    expect(() => run(tmp)).toThrow();
  });
  it('excalidraw output is importable', () => {
    const x = JSON.parse(readFileSync(`${src}/overview.excalidraw`, 'utf8'));
    expect([x.type, x.elements.some((e: { type: string }) => e.type === 'arrow')]).toEqual(['excalidraw', true]);
  });
});
