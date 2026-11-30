import { describe, expect, it, vi } from 'vitest';
import { createAudioEngine } from './engine';

function setup() {
  const made: FakeCtx[] = [];
  const node = () => ({ connect: vi.fn((n: unknown) => n), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
    frequency: { value: 0 }, gain: { value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() } });
  class FakeCtx {
    state = 'suspended'; currentTime = 0; destination = {}; osc: ReturnType<typeof node>[] = [];
    constructor() { made.push(this); }
    createOscillator() { const n = node(); this.osc.push(n); return n; }
    createGain() { return node(); }
    resume = vi.fn(async () => { this.state = 'running'; });
    suspend = vi.fn(async () => { this.state = 'suspended'; });
    close = vi.fn(async () => { this.state = 'closed'; });
  }
  const doc = Object.assign(new EventTarget(), { hidden: false }) as unknown as Document & { hidden: boolean };
  return { made, doc, engine: createAudioEngine({ ctor: FakeCtx as unknown as typeof AudioContext, doc }) };
}

describe('audio engine', () => {
  it('creates no context and plays nothing until enabled', () => {
    const { made, engine } = setup();
    engine.play('bloom');
    expect(made).toHaveLength(0);
  });
  it('enable() gates context creation; sfx then play; disable() mutes', async () => {
    const { made, engine } = setup();
    await engine.enable();
    expect(made).toHaveLength(1);
    expect(made[0].resume).toHaveBeenCalled();
    const n = made[0].osc.length;
    engine.play('plant');
    expect(made[0].osc.length).toBe(n + 2);
    engine.disable();
    engine.play('plant');
    expect(made[0].osc.length).toBe(n + 2);
    expect(made[0].suspend).toHaveBeenCalled();
    await engine.enable();
    expect(made).toHaveLength(1);
  });
  it('suspends when hidden and resumes when visible', async () => {
    const { made, engine, doc } = setup();
    await engine.enable();
    doc.hidden = true; doc.dispatchEvent(new Event('visibilitychange'));
    expect(made[0].suspend).toHaveBeenCalled();
    doc.hidden = false; doc.dispatchEvent(new Event('visibilitychange'));
    expect(made[0].resume).toHaveBeenCalledTimes(2);
  });
  it('dispose() stops nodes, closes context and removes listeners', async () => {
    const { made, engine, doc } = setup();
    await engine.enable();
    engine.dispose();
    expect(made[0].osc.every((o) => o.stop.mock.calls.length === 1)).toBe(true);
    expect(made[0].close).toHaveBeenCalled();
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(made[0].resume).toHaveBeenCalledTimes(1);
  });
});
