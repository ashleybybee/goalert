/* global jest */
import { GraphQLError } from 'graphql'
import { isKnownError, isDestFieldError, isInputFieldError } from './errtypes'

function makeError(
  code: string,
  opts?: { path?: ReadonlyArray<string | number> },
): GraphQLError {
  return new GraphQLError('test', {
    path: opts?.path || ['mutation'],
    extensions: { code },
  })
}

describe('isKnownError', () => {
  it('should return true for INVALID_INPUT_VALUE', () => {
    expect(isKnownError(makeError('INVALID_INPUT_VALUE'))).toBe(true)
  })

  it('should return true for INVALID_DEST_FIELD_VALUE', () => {
    expect(isKnownError(makeError('INVALID_DEST_FIELD_VALUE'))).toBe(true)
  })

  it('should return true for EXPR_TOO_COMPLEX', () => {
    expect(isKnownError(makeError('EXPR_TOO_COMPLEX'))).toBe(true)
  })

  it('should return true for INVALID_MAP_FIELD_VALUE', () => {
    expect(isKnownError(makeError('INVALID_MAP_FIELD_VALUE'))).toBe(true)
  })

  it('should return false for unknown error code', () => {
    const spy = jest.spyOn(console, 'log').mockImplementation()
    expect(isKnownError(makeError('UNKNOWN_CODE'))).toBe(false)
    spy.mockRestore()
  })

  it('should return false for null', () => {
    expect(isKnownError(null)).toBe(false)
  })

  it('should return false for undefined', () => {
    expect(isKnownError(undefined)).toBe(false)
  })

  it('should return false for plain object without path', () => {
    expect(isKnownError({ extensions: { code: 'INVALID_INPUT_VALUE' } })).toBe(
      false,
    )
  })

  it('should return false for plain object without extensions', () => {
    expect(isKnownError({ path: ['a'] })).toBe(false)
  })

  it('should return false for object without code in extensions', () => {
    const err = new GraphQLError('test', {
      path: ['a'],
      extensions: {},
    })
    expect(isKnownError(err)).toBe(false)
  })
})

describe('isDestFieldError', () => {
  it('should return true for INVALID_DEST_FIELD_VALUE', () => {
    const err = new GraphQLError('test', {
      path: ['mutation'],
      extensions: { code: 'INVALID_DEST_FIELD_VALUE', fieldID: 'email' },
    })
    expect(isDestFieldError(err)).toBe(true)
  })

  it('should return false for INVALID_INPUT_VALUE', () => {
    expect(isDestFieldError(makeError('INVALID_INPUT_VALUE'))).toBe(false)
  })

  it('should return false for non-GraphQL objects', () => {
    expect(isDestFieldError(null)).toBe(false)
    expect(isDestFieldError({ message: 'err' })).toBe(false)
  })
})

describe('isInputFieldError', () => {
  it('should return true for INVALID_INPUT_VALUE', () => {
    expect(isInputFieldError(makeError('INVALID_INPUT_VALUE'))).toBe(true)
  })

  it('should return false for INVALID_DEST_FIELD_VALUE', () => {
    expect(isInputFieldError(makeError('INVALID_DEST_FIELD_VALUE'))).toBe(false)
  })

  it('should return false for non-GraphQL objects', () => {
    expect(isInputFieldError(null)).toBe(false)
    expect(isInputFieldError(undefined)).toBe(false)
  })
})
