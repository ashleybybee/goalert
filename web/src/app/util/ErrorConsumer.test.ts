// Provide a minimal `window` global so ErrorConsumer's FinalizationRegistry
// check doesn't throw ReferenceError in the Node test environment.
;(globalThis as Record<string, unknown>).window = globalThis

import { ErrorConsumer, useErrorConsumer } from './ErrorConsumer'
import type { CombinedError } from 'urql'
import type { GraphQLError } from 'graphql'

// Helper to build a minimal CombinedError-like object
function makeCombinedError(opts: {
  networkError?: Error
  graphQLErrors?: Partial<GraphQLError>[]
  message?: string
}): CombinedError {
  return {
    networkError: opts.networkError ?? null,
    graphQLErrors: (opts.graphQLErrors as GraphQLError[]) ?? [],
    message: opts.message ?? '',
  } as unknown as CombinedError
}

describe('ErrorConsumer', () => {
  describe('constructor and append', () => {
    it('should handle null/undefined input', () => {
      const ec = new ErrorConsumer(null)
      expect(ec.hasErrors()).toBe(false)
      expect(ec.hadErrors).toBe(false)
    })

    it('should handle undefined input', () => {
      const ec = new ErrorConsumer(undefined)
      expect(ec.hasErrors()).toBe(false)
    })

    it('should handle no arguments', () => {
      const ec = new ErrorConsumer()
      expect(ec.hasErrors()).toBe(false)
    })

    it('should capture network errors', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          networkError: new Error('network failure'),
        }),
      )
      expect(ec.hasErrors()).toBe(true)
      expect(ec.hadErrors).toBe(true)
      const remaining = ec.remaining()
      expect(remaining).toEqual(['network failure'])
    })

    it('should capture standard graphQL errors', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'something went wrong',
              path: ['mutation', 'field'],
              extensions: {
                code: 'INVALID_INPUT_VALUE',
              },
            },
          ],
        }),
      )
      expect(ec.hasErrors()).toBe(true)
    })

    it('should capture legacy field errors (isFieldError)', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'bad name',
              path: ['createUser'],
              extensions: {
                isFieldError: true,
                fieldName: 'name',
              },
            },
          ],
        }),
      )
      expect(ec.hasErrors()).toBe(true)
      const msg = ec.getErrorByField('name')
      expect(msg).toBe('bad name')
    })

    it('should capture legacy multi-field errors (isMultiFieldError)', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'multiple errors',
              path: ['createUser'],
              extensions: {
                isMultiFieldError: true,
                fieldErrors: [
                  { fieldName: 'email', message: 'invalid email' },
                  { fieldName: 'phone', message: 'invalid phone' },
                ],
              },
            },
          ],
        }),
      )
      expect(ec.hasErrors()).toBe(true)
      expect(ec.getErrorByField('email')).toBe('invalid email')
      expect(ec.getErrorByField('phone')).toBe('invalid phone')
    })

    it('should capture errors with fieldID extension', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'dest error',
              path: ['setDest', 'type'],
              extensions: {
                code: 'INVALID_DEST_FIELD_VALUE',
                fieldID: 'dest-type',
              },
            },
          ],
        }),
      )
      expect(ec.getErrorByField('dest-type')).toBe('dest error')
    })

    it('should capture errors with key extension as fieldID fallback', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'key error',
              path: ['setDest', 'values'],
              extensions: {
                code: 'INVALID_MAP_FIELD_VALUE',
                key: 'my-key',
              },
            },
          ],
        }),
      )
      expect(ec.getErrorByField('my-key')).toBe('key error')
    })

    it('should handle plain message error with no graphQLErrors or networkError', () => {
      const ec = new ErrorConsumer({
        message: 'generic error',
        graphQLErrors: undefined,
        networkError: undefined,
      } as unknown as CombinedError)
      expect(ec.hasErrors()).toBe(true)
      expect(ec.remaining()).toEqual(['generic error'])
    })

    it('should handle append chaining', () => {
      const ec = new ErrorConsumer()
      ec.append(
        makeCombinedError({
          networkError: new Error('err1'),
        }),
      ).append(
        makeCombinedError({
          networkError: new Error('err2'),
        }),
      )
      expect(ec.remaining()).toEqual(['err1', 'err2'])
    })

    it('append with null/undefined should be a no-op', () => {
      const ec = new ErrorConsumer()
      ec.append(null)
      ec.append(undefined)
      expect(ec.hasErrors()).toBe(false)
    })
  })

  describe('hadErrors', () => {
    it('should return false when no errors were ever added', () => {
      const ec = new ErrorConsumer()
      expect(ec.hadErrors).toBe(false)
    })

    it('should return true after errors were added even if consumed', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          networkError: new Error('oops'),
        }),
      )
      expect(ec.hadErrors).toBe(true)
      ec.remaining()
      expect(ec.hadErrors).toBe(true)
    })
  })

  describe('getErrorByField', () => {
    it('should return undefined for unknown field', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'err',
              path: ['p'],
              extensions: { code: 'INVALID_INPUT_VALUE', fieldID: 'foo' },
            },
          ],
        }),
      )
      expect(ec.getErrorByField('bar')).toBeUndefined()
    })

    it('should consume (remove) the error after returning it', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'err',
              path: ['p'],
              extensions: { code: 'INVALID_INPUT_VALUE', fieldID: 'foo' },
            },
          ],
        }),
      )
      expect(ec.getErrorByField('foo')).toBe('err')
      expect(ec.getErrorByField('foo')).toBeUndefined()
      expect(ec.hasErrors()).toBe(false)
    })

    it('should match by RegExp', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'regex match',
              path: ['p'],
              extensions: {
                code: 'INVALID_INPUT_VALUE',
                fieldID: 'dest-phone-number',
              },
            },
          ],
        }),
      )
      expect(ec.getErrorByField(/^dest-/)).toBe('regex match')
    })

    it('should return the first matching error only', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'first',
              path: ['p'],
              extensions: { code: 'INVALID_INPUT_VALUE', fieldID: 'foo' },
            },
            {
              message: 'second',
              path: ['p'],
              extensions: { code: 'INVALID_INPUT_VALUE', fieldID: 'foo' },
            },
          ],
        }),
      )
      expect(ec.getErrorByField('foo')).toBe('first')
      expect(ec.getErrorByField('foo')).toBe('second')
    })
  })

  describe('getErrorByPath', () => {
    it('should return undefined for non-matching path', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'err',
              path: ['a', 'b'],
              extensions: { code: 'INVALID_INPUT_VALUE' },
            },
          ],
        }),
      )
      expect(ec.getErrorByPath('x.y')).toBeUndefined()
    })

    it('should return and consume error by exact path string', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'path err',
              path: ['mutation', 'input'],
              extensions: { code: 'INVALID_INPUT_VALUE' },
            },
          ],
        }),
      )
      expect(ec.getErrorByPath('mutation.input')).toBe('path err')
      expect(ec.getErrorByPath('mutation.input')).toBeUndefined()
    })

    it('should match by RegExp', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'regex path',
              path: ['mutation', 'createService'],
              extensions: { code: 'INVALID_INPUT_VALUE' },
            },
          ],
        }),
      )
      expect(ec.getErrorByPath(/createService$/)).toBe('regex path')
    })
  })

  describe('getErrorMap', () => {
    it('should return errors keyed by fieldID for matching path', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'bad type',
              path: ['setDest'],
              extensions: {
                code: 'INVALID_DEST_FIELD_VALUE',
                fieldID: 'type',
              },
            },
            {
              message: 'bad value',
              path: ['setDest'],
              extensions: {
                code: 'INVALID_DEST_FIELD_VALUE',
                fieldID: 'value',
              },
            },
          ],
        }),
      )
      const map = ec.getErrorMap('setDest')
      expect(map).toEqual({ type: 'bad type', value: 'bad value' })
      expect(ec.hasErrors()).toBe(false)
    })

    it('should skip errors with empty fieldID', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'no field',
              path: ['setDest'],
              extensions: { code: 'INVALID_INPUT_VALUE' },
            },
          ],
        }),
      )
      const map = ec.getErrorMap('setDest')
      expect(map).toEqual({})
      expect(ec.hasErrors()).toBe(true) // not consumed
    })

    it('should skip errors with non-matching path', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'wrong path',
              path: ['other'],
              extensions: {
                code: 'INVALID_DEST_FIELD_VALUE',
                fieldID: 'field1',
              },
            },
          ],
        }),
      )
      const map = ec.getErrorMap('setDest')
      expect(map).toEqual({})
      expect(ec.hasErrors()).toBe(true)
    })

    it('should support RegExp path matching', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'err1',
              path: ['mutation', 'setDest'],
              extensions: {
                code: 'INVALID_DEST_FIELD_VALUE',
                fieldID: 'phone',
              },
            },
          ],
        }),
      )
      const map = ec.getErrorMap(/setDest$/)
      expect(map).toEqual({ phone: 'err1' })
    })

    it('should only take first error per fieldID', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'first',
              path: ['p'],
              extensions: {
                code: 'INVALID_DEST_FIELD_VALUE',
                fieldID: 'f',
              },
            },
            {
              message: 'second',
              path: ['p'],
              extensions: {
                code: 'INVALID_DEST_FIELD_VALUE',
                fieldID: 'f',
              },
            },
          ],
        }),
      )
      const map = ec.getErrorMap('p')
      expect(map).toEqual({ f: 'first' })
    })
  })

  describe('remaining and done', () => {
    it('should return all remaining error messages', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          graphQLErrors: [
            {
              message: 'err1',
              path: ['a'],
              extensions: { code: 'INVALID_INPUT_VALUE' },
            },
            {
              message: 'err2',
              path: ['b'],
              extensions: { code: 'INVALID_INPUT_VALUE' },
            },
          ],
        }),
      )
      const remaining = ec.remaining()
      expect(remaining).toEqual(['err1', 'err2'])
    })

    it('should mark the consumer as done after remaining()', () => {
      const ec = new ErrorConsumer()
      ec.remaining()
      expect(() => ec.getErrorByField('x')).toThrow(/already done/)
      expect(() => ec.getErrorByPath('x')).toThrow(/already done/)
      expect(() => ec.getErrorMap('x')).toThrow(/already done/)
      expect(() => ec.remaining()).toThrow(/already done/)
    })

    it('done() should log and mark as done', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
      const ec = new ErrorConsumer(
        makeCombinedError({
          networkError: new Error('leftover'),
        }),
      )
      ec.done()
      expect(consoleSpy).toHaveBeenCalledWith('leftover')
      expect(() => ec.remaining()).toThrow(/already done/)
      consoleSpy.mockRestore()
    })

    it('done() should not log if no errors remain', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
      const ec = new ErrorConsumer(
        makeCombinedError({
          networkError: new Error('consumed'),
        }),
      )
      ec.remaining() // consume first via remaining
      // now done() should throw since remaining() already called
      expect(() => ec.done()).toThrow(/already done/)
      consoleSpy.mockRestore()
    })
  })

  describe('remainingLegacy', () => {
    it('should return errors as {message} objects', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          networkError: new Error('legacy error'),
        }),
      )
      expect(ec.remainingLegacy()).toEqual([{ message: 'legacy error' }])
    })
  })

  describe('remainingLegacyCallback', () => {
    it('should return a function that returns legacy errors', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          networkError: new Error('callback error'),
        }),
      )
      const fn = ec.remainingLegacyCallback()
      expect(typeof fn).toBe('function')
      expect(fn()).toEqual([{ message: 'callback error' }])
    })

    it('should cache result on subsequent calls', () => {
      const ec = new ErrorConsumer(
        makeCombinedError({
          networkError: new Error('cached'),
        }),
      )
      const fn = ec.remainingLegacyCallback()
      const first = fn()
      const second = fn()
      expect(first).toBe(second) // same reference
    })
  })

  describe('doneCheck prevents reuse', () => {
    it('should throw after done()', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
      const ec = new ErrorConsumer()
      ec.done()
      expect(() => ec.getErrorByField('x')).toThrow(/already done/)
      consoleSpy.mockRestore()
    })
  })
})

describe('useErrorConsumer', () => {
  it('should return an ErrorConsumer instance', () => {
    const ec = useErrorConsumer(null)
    expect(ec).toBeInstanceOf(ErrorConsumer)
    expect(ec.hasErrors()).toBe(false)
  })

  it('should pass error through to consumer', () => {
    const ec = useErrorConsumer(
      makeCombinedError({
        networkError: new Error('hook err'),
      }),
    )
    expect(ec.hasErrors()).toBe(true)
    expect(ec.remaining()).toEqual(['hook err'])
  })
})
