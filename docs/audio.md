# Audio
`src/audio/engine.ts` synthesises all sound with WebAudio; there are no samples. It is silent by default: no
`AudioContext` exists until `enable()` runs from a user gesture after opt-in. `disable()` mutes, it suspends when the
tab is hidden, and `dispose()` stops and disconnects nodes and closes the context.
Credit: the A2/E3 sine pad and the plant, bloom and level-up chimes are original synthesis written for Bloom.
