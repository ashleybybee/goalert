import { isKnownError, isDestFieldError, isInputFieldError } from './errtypes'

describe('isKnownError', () => {
  it('should return false for null/undefined', () => {
    expect(isKnownError(null)).toBe(false)
    expect(isKnownError(undefined)).toBe(false)
  })

  it('should return false for plain objects without path/extensions', () => {
    expect(isKnownError({ message: 'oops' })).toBe(false)
    expect(isKnownError({})).toBe(false)
  })

  it('should return false for objects with path but no extensions', () => {
    expect(isKnownError({ path: ['a'], message: 'err' })).toBe(false)
  })

  it('should return false for objects with extensions but no code', () => {
    expect(
      isKnownError({ path: ['a'], extensions: {}, message: 'err' }),
    ).toBe(false)
  })

  it('should return false for unknown error codes', () => {
    expect(
      isKnownError({
        path: ['a'],
        extensions: { code: 'UNKNOWN_CODE' },
        message: 'err',
      }),
    ).toBe(false)
  })

  it('should return true for INVALID_INPUT_VALUE', () => {
    expect(
      isKnownError({
        path: ['a'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
        message: 'err',
      }),
    ).toBe(true)
  })

  it('should return true for INVALID_DEST_FIELD_VALUE', () => {
    expect(
      isKnownError({
        path: ['a'],
        extensions: { code: 'INVALID_DEST_FIELD_VALUE' },
        message: 'err',
      }),
    ).toBe(true)
  })

  it('should return true for EXPR_TOO_COMPLEX', () => {
    expect(
      isKnownError({
        path: ['a'],
        extensions: { code: 'EXPR_TOO_COMPLEX' },
        message: 'err',
      }),
    ).toBe(true)
  })

  it('should return true for INVALID_MAP_FIELD_VALUE', () => {
    expect(
      isKnownError({
        path: ['a'],
        extensions: { code: 'INVALID_MAP_FIELD_VALUE' },
        message: 'err',
      }),
    ).toBe(true)
  })
})

describe('isDestFieldError', () => {
  it('should return false for non-known errors', () => {
    expect(isDestFieldError(null)).toBe(false)
    expect(
      isDestFieldError({
        path: ['a'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
        message: 'err',
      }),
    ).toBe(false)
  })

  it('should return true for INVALID_DEST_FIELD_VALUE errors', () => {
    expect(
      isDestFieldError({
        path: ['a'],
        extensions: { code: 'INVALID_DEST_FIELD_VALUE', fieldID: 'x' },
        message: 'err',
      }),
    ).toBe(true)
  })
})

describe('isInputFieldError', () => {
  it('should return false for non-known errors', () => {
    expect(isInputFieldError(null)).toBe(false)
    expect(
      isInputFieldError({
        path: ['a'],
        extensions: { code: 'INVALID_DEST_FIELD_VALUE' },
        message: 'err',
      }),
    ).toBe(false)
  })

  it('should return true for INVALID_INPUT_VALUE errors', () => {
    expect(
      isInputFieldError({
        path: ['a'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
        message: 'err',
      }),
    ).toBe(true)
  })
})
