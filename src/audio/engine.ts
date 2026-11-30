export type Sfx = 'plant' | 'bloom' | 'levelUp';
export interface AudioEngine {
  enable(): Promise<void>;
  disable(): void;
  readonly enabled: boolean;
  play(sfx: Sfx): void;
  dispose(): void;
}
interface Opts { ctor?: typeof AudioContext; doc?: Document }
const NOTES: Record<Sfx, number[]> = {
  plant: [196, 262],
  bloom: [392, 494, 587],
  levelUp: [262, 330, 392, 523],
};
export function createAudioEngine(opts: Opts = {}): AudioEngine {
  const doc = opts.doc ?? (typeof document === 'undefined' ? undefined : document);
  const Ctor = opts.ctor ?? (typeof AudioContext === 'undefined' ? undefined : AudioContext);
  let ctx: AudioContext | undefined;
  let master: GainNode | undefined;
  let drone: OscillatorNode[] = [];
  let on = false;

  const tone = (freq: number, at: number, dur: number, peak: number) => {
    if (!ctx || !master) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(master);
    o.start(at); o.stop(at + dur + 0.05);
    o.onended = () => { o.disconnect(); g.disconnect(); };
  };
  const startDrone = () => {
    if (!ctx || !master || drone.length) return;
    const pad = ctx.createGain();
    pad.gain.value = 0.04;
    pad.connect(master);
    drone = [110, 110.4, 165].map((f) => {
      const o = ctx!.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      o.connect(pad);
      o.start();
      return o;
    });
  };
  const onVisibility = () => {
    if (!ctx || !on) return;
    void (doc?.hidden ? ctx.suspend() : ctx.resume());
  };
  return {
    get enabled() { return on; },
    async enable() {
      if (!Ctor) return;
      if (!ctx) {
        ctx = new Ctor();
        master = ctx.createGain();
        master.connect(ctx.destination);
        doc?.addEventListener('visibilitychange', onVisibility);
      }
      on = true;
      master!.gain.value = 1;
      startDrone();
      if (!doc?.hidden) await ctx.resume();
    },
    disable() {
      on = false;
      if (master) master.gain.value = 0;
      void ctx?.suspend();
    },
    play(sfx) {
      if (!on || !ctx || ctx.state === 'suspended') return;
      NOTES[sfx].forEach((f, i) => tone(f, ctx!.currentTime + i * 0.12, 0.6, 0.15));
    },
    dispose() {
      doc?.removeEventListener('visibilitychange', onVisibility);
      drone.forEach((o) => { o.stop(); o.disconnect(); }); drone = [];
      master?.disconnect();
      void ctx?.close();
      ctx = master = undefined;
      on = false;
    },
  };
}
