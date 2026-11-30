import { describe, expect, it } from 'vitest'
import { CameraRig } from './CameraRig'

describe('CameraRig', () => {
  it('is a ref-forwarding component (exposes CameraApi: home, focus, target)', () => {
    expect((CameraRig as unknown as { $$typeof: symbol }).$$typeof.toString()).toContain('forward_ref')
  })
})
