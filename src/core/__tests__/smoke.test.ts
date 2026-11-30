import { describe, it, expect } from 'vitest'
import { CORE_VERSION } from '../index'

describe('core scaffold', () => {
  it('exposes a version', () => {
    expect(CORE_VERSION).toBeTruthy()
  })
})
