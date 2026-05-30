import { isKnownError, isDestFieldError, isInputFieldError } from './errtypes'

describe('isKnownError', () => {
  it('should return false for null/undefined', () => {
    expect(isKnownError(null)).toBe(false)
    expect(isKnownError(undefined)).toBe(false)
  })

  it('should return false for non-objects', () => {
    expect(isKnownError('string')).toBe(false)
    expect(isKnownError(42)).toBe(false)
    expect(isKnownError(true)).toBe(false)
  })

  it('should return false for objects missing path', () => {
    expect(
      isKnownError({
        extensions: { code: 'INVALID_INPUT_VALUE' },
      }),
    ).toBe(false)
  })

  it('should return false for objects missing extensions', () => {
    expect(
      isKnownError({
        path: ['foo'],
      }),
    ).toBe(false)
  })

  it('should return false for objects missing extensions.code', () => {
    expect(
      isKnownError({
        path: ['foo'],
        extensions: {},
      }),
    ).toBe(false)
  })

  it('should return false for unknown error codes', () => {
    expect(
      isKnownError({
        path: ['foo'],
        extensions: { code: 'UNKNOWN_CODE' },
      }),
    ).toBe(false)
  })

  it('should return true for INVALID_INPUT_VALUE', () => {
    expect(
      isKnownError({
        path: ['foo'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      }),
    ).toBe(true)
  })

  it('should return true for INVALID_DEST_FIELD_VALUE', () => {
    expect(
      isKnownError({
        path: ['foo', 'bar'],
        extensions: { code: 'INVALID_DEST_FIELD_VALUE', fieldID: 'myField' },
      }),
    ).toBe(true)
  })

  it('should return true for EXPR_TOO_COMPLEX', () => {
    expect(
      isKnownError({
        path: ['a'],
        extensions: { code: 'EXPR_TOO_COMPLEX' },
      }),
    ).toBe(true)
  })

  it('should return true for INVALID_MAP_FIELD_VALUE', () => {
    expect(
      isKnownError({
        path: ['x'],
        extensions: { code: 'INVALID_MAP_FIELD_VALUE' },
      }),
    ).toBe(true)
  })
})

describe('isDestFieldError', () => {
  it('should return false for non-known errors', () => {
    expect(isDestFieldError(null)).toBe(false)
    expect(isDestFieldError({ path: ['a'], extensions: {} })).toBe(false)
  })

  it('should return false for known errors with different codes', () => {
    expect(
      isDestFieldError({
        path: ['a'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      }),
    ).toBe(false)
    expect(
      isDestFieldError({
        path: ['a'],
        extensions: { code: 'EXPR_TOO_COMPLEX' },
      }),
    ).toBe(false)
  })

  it('should return true for INVALID_DEST_FIELD_VALUE', () => {
    expect(
      isDestFieldError({
        path: ['a'],
        extensions: { code: 'INVALID_DEST_FIELD_VALUE', fieldID: 'f1' },
      }),
    ).toBe(true)
  })
})

describe('isInputFieldError', () => {
  it('should return false for non-known errors', () => {
    expect(isInputFieldError(null)).toBe(false)
    expect(isInputFieldError({ path: ['a'], extensions: {} })).toBe(false)
  })

  it('should return false for known errors with different codes', () => {
    expect(
      isInputFieldError({
        path: ['a'],
        extensions: { code: 'INVALID_DEST_FIELD_VALUE', fieldID: 'f' },
      }),
    ).toBe(false)
    expect(
      isInputFieldError({
        path: ['a'],
        extensions: { code: 'EXPR_TOO_COMPLEX' },
      }),
    ).toBe(false)
  })

  it('should return true for INVALID_INPUT_VALUE', () => {
    expect(
      isInputFieldError({
        path: ['a'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      }),
    ).toBe(true)
  })
})
