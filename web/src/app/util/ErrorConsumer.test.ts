// Provide a minimal `window` global so ErrorConsumer's FinalizationRegistry
// check doesn't throw.
import { CombinedError } from 'urql'
import { GraphQLError } from 'graphql'
import { ErrorConsumer, useErrorConsumer } from './ErrorConsumer'
;(globalThis as Record<string, unknown>).window = globalThis

function makeCombinedError(
  graphQLErrors: GraphQLError[],
  networkError?: Error,
): CombinedError {
  return {
    graphQLErrors,
    networkError: networkError || null,
    message: graphQLErrors.map((e) => e.message).join('; '),
  } as unknown as CombinedError
}

describe('ErrorConsumer', () => {
  describe('constructor and append', () => {
    it('should create with no errors when given undefined', () => {
      const ec = new ErrorConsumer(undefined)
      expect(ec.hasErrors()).toBe(false)
      expect(ec.hadErrors).toBe(false)
    })

    it('should create with no errors when given null', () => {
      const ec = new ErrorConsumer(null)
      expect(ec.hasErrors()).toBe(false)
    })

    it('should parse graphQL errors from CombinedError', () => {
      const err = makeCombinedError([
        {
          message: 'invalid input',
          path: ['createUser'],
          extensions: { code: 'INVALID_INPUT_VALUE' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      expect(ec.hasErrors()).toBe(true)
      expect(ec.hadErrors).toBe(true)
    })

    it('should handle network errors', () => {
      const err = makeCombinedError([], new Error('network down'))
      const ec = new ErrorConsumer(err)
      expect(ec.hasErrors()).toBe(true)
    })

    it('should handle field errors with isFieldError extension', () => {
      const err = makeCombinedError([
        {
          message: 'bad name',
          path: ['op'],
          extensions: { isFieldError: true, fieldName: 'name' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      expect(ec.hasErrors()).toBe(true)
      expect(ec.getErrorByField('name')).toBe('bad name')
    })

    it('should handle multi-field errors', () => {
      const err = makeCombinedError([
        {
          message: 'validation failed',
          path: ['op'],
          extensions: {
            isMultiFieldError: true,
            fieldErrors: [
              { fieldName: 'name', message: 'too short' },
              { fieldName: 'email', message: 'invalid' },
            ],
          },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByField('name')).toBe('too short')
      expect(ec.getErrorByField('email')).toBe('invalid')
    })

    it('should handle errors with code extension', () => {
      const err = makeCombinedError([
        {
          message: 'field error',
          path: ['mutation', 'create'],
          extensions: {
            code: 'INVALID_INPUT_VALUE',
            fieldID: 'myField',
          },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      expect(ec.hasErrors()).toBe(true)
      expect(ec.getErrorByField('myField')).toBe('field error')
    })

    it('should handle errors with key extension', () => {
      const err = makeCombinedError([
        {
          message: 'key error',
          path: ['op'],
          extensions: { key: 'someKey' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByField('someKey')).toBe('key error')
    })

    it('should handle CombinedError with only message (no graphQL/network)', () => {
      const err = {
        message: 'generic failure',
        graphQLErrors: undefined,
        networkError: undefined,
      } as unknown as CombinedError

      const ec = new ErrorConsumer(err)
      expect(ec.hasErrors()).toBe(true)
    })

    it('append should be chainable', () => {
      const err1 = makeCombinedError([
        {
          message: 'err1',
          path: ['a'],
          extensions: { code: 'E1', fieldID: 'f1' },
        } as unknown as GraphQLError,
      ])
      const err2 = makeCombinedError([
        {
          message: 'err2',
          path: ['b'],
          extensions: { code: 'E2', fieldID: 'f2' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer().append(err1).append(err2)
      expect(ec.getErrorByField('f1')).toBe('err1')
      expect(ec.getErrorByField('f2')).toBe('err2')
    })

    it('append with undefined should be a no-op', () => {
      const ec = new ErrorConsumer()
      ec.append(undefined)
      expect(ec.hasErrors()).toBe(false)
    })
  })

  describe('getErrorByField', () => {
    it('should return and consume matching error by string', () => {
      const err = makeCombinedError([
        {
          message: 'bad name',
          path: ['op'],
          extensions: { isFieldError: true, fieldName: 'name' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByField('name')).toBe('bad name')
      // second call returns undefined (consumed)
      expect(ec.getErrorByField('name')).toBeUndefined()
    })

    it('should return and consume matching error by RegExp', () => {
      const err = makeCombinedError([
        {
          message: 'bad email',
          path: ['op'],
          extensions: { isFieldError: true, fieldName: 'user.email' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByField(/email/)).toBe('bad email')
      expect(ec.getErrorByField(/email/)).toBeUndefined()
    })

    it('should return undefined for non-matching field', () => {
      const err = makeCombinedError([
        {
          message: 'err',
          path: ['op'],
          extensions: { isFieldError: true, fieldName: 'name' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByField('nonexistent')).toBeUndefined()
    })

    it('should throw after done() is called', () => {
      const ec = new ErrorConsumer()
      ec.done()
      expect(() => ec.getErrorByField('x')).toThrow(
        'ErrorConsumer is already done',
      )
    })
  })

  describe('getErrorByPath', () => {
    it('should return and consume error by exact path string', () => {
      const err = makeCombinedError([
        {
          message: 'path error',
          path: ['mutation', 'create'],
          extensions: { code: 'ERR' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByPath('mutation.create')).toBe('path error')
      expect(ec.getErrorByPath('mutation.create')).toBeUndefined()
    })

    it('should return and consume error by RegExp path', () => {
      const err = makeCombinedError([
        {
          message: 'regex path',
          path: ['mutation', 'update'],
          extensions: { code: 'ERR' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByPath(/update/)).toBe('regex path')
    })

    it('should return undefined for non-matching path', () => {
      const ec = new ErrorConsumer()
      expect(ec.getErrorByPath('no.match')).toBeUndefined()
    })

    it('should throw after remaining() is called', () => {
      const ec = new ErrorConsumer()
      ec.remaining()
      expect(() => ec.getErrorByPath('x')).toThrow(
        'ErrorConsumer is already done',
      )
    })
  })

  describe('getErrorMap', () => {
    it('should return map of fieldID->message for matching path', () => {
      const err = makeCombinedError([
        {
          message: 'bad name',
          path: ['op'],
          extensions: { code: 'ERR', fieldID: 'name' },
        } as unknown as GraphQLError,
        {
          message: 'bad email',
          path: ['op'],
          extensions: { code: 'ERR', fieldID: 'email' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      const map = ec.getErrorMap('op')
      expect(map).toEqual({ name: 'bad name', email: 'bad email' })
      expect(ec.hasErrors()).toBe(false)
    })

    it('should skip errors with empty fieldID', () => {
      const err = makeCombinedError([
        {
          message: 'no field',
          path: ['op'],
          extensions: { code: 'ERR' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      const map = ec.getErrorMap('op')
      expect(map).toEqual({})
      expect(ec.hasErrors()).toBe(true)
    })

    it('should support RegExp path', () => {
      const err = makeCombinedError([
        {
          message: 'err val',
          path: ['mutation', 'createUser'],
          extensions: { code: 'ERR', fieldID: 'field1' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      const map = ec.getErrorMap(/createUser/)
      expect(map).toEqual({ field1: 'err val' })
    })

    it('should not overwrite first error for duplicate fieldIDs', () => {
      const err = makeCombinedError([
        {
          message: 'first',
          path: ['op'],
          extensions: { code: 'A', fieldID: 'dup' },
        } as unknown as GraphQLError,
        {
          message: 'second',
          path: ['op'],
          extensions: { code: 'B', fieldID: 'dup' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      const map = ec.getErrorMap('op')
      expect(map.dup).toBe('first')
    })
  })

  describe('hasErrors', () => {
    it('should return false when no errors', () => {
      expect(new ErrorConsumer().hasErrors()).toBe(false)
    })

    it('should return true when errors exist', () => {
      const err = makeCombinedError([
        {
          message: 'x',
          path: ['a'],
          extensions: { code: 'E' },
        } as unknown as GraphQLError,
      ])
      expect(new ErrorConsumer(err).hasErrors()).toBe(true)
    })

    it('should return false after all errors consumed', () => {
      const err = makeCombinedError([
        {
          message: 'x',
          path: ['a'],
          extensions: { code: 'E', fieldID: 'f' },
        } as unknown as GraphQLError,
      ])
      const ec = new ErrorConsumer(err)
      ec.getErrorByField('f')
      expect(ec.hasErrors()).toBe(false)
    })
  })

  describe('hadErrors', () => {
    it('should be false if never had errors', () => {
      expect(new ErrorConsumer().hadErrors).toBe(false)
    })

    it('should be true after errors are consumed', () => {
      const err = makeCombinedError([
        {
          message: 'x',
          path: ['a'],
          extensions: { code: 'E', fieldID: 'f' },
        } as unknown as GraphQLError,
      ])
      const ec = new ErrorConsumer(err)
      ec.getErrorByField('f')
      expect(ec.hasErrors()).toBe(false)
      expect(ec.hadErrors).toBe(true)
    })
  })

  describe('remaining', () => {
    it('should return all remaining error messages', () => {
      const err = makeCombinedError([
        {
          message: 'err1',
          path: ['a'],
          extensions: { code: 'E1' },
        } as unknown as GraphQLError,
        {
          message: 'err2',
          path: ['b'],
          extensions: { code: 'E2' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      const msgs = ec.remaining()
      expect(msgs).toHaveLength(2)
      expect(msgs).toContain('err1')
      expect(msgs).toContain('err2')
    })

    it('should mark consumer as done', () => {
      const ec = new ErrorConsumer()
      ec.remaining()
      expect(() => ec.getErrorByField('x')).toThrow()
    })

    it('should return only unconsumed errors', () => {
      const err = makeCombinedError([
        {
          message: 'consumed',
          path: ['a'],
          extensions: { code: 'E', fieldID: 'f' },
        } as unknown as GraphQLError,
        {
          message: 'remaining',
          path: ['b'],
          extensions: { code: 'E2' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      ec.getErrorByField('f')
      const msgs = ec.remaining()
      expect(msgs).toEqual(['remaining'])
    })
  })

  describe('remainingLegacy', () => {
    it('should return remaining errors as {message} objects', () => {
      const err = makeCombinedError([
        {
          message: 'legacy err',
          path: ['a'],
          extensions: { code: 'E' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      const result = ec.remainingLegacy()
      expect(result).toEqual([{ message: 'legacy err' }])
    })
  })

  describe('remainingLegacyCallback', () => {
    it('should return a function that returns legacy errors once', () => {
      const err = makeCombinedError([
        {
          message: 'cb err',
          path: ['a'],
          extensions: { code: 'E' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      const cb = ec.remainingLegacyCallback()
      const first = cb()
      const second = cb()
      expect(first).toEqual([{ message: 'cb err' }])
      expect(second).toBe(first) // same reference, memoized
    })
  })

  describe('done', () => {
    it('should mark consumer as done', () => {
      const ec = new ErrorConsumer()
      ec.done()
      expect(() => ec.getErrorByField('x')).toThrow(
        'ErrorConsumer is already done',
      )
      expect(() => ec.getErrorByPath('x')).toThrow(
        'ErrorConsumer is already done',
      )
      expect(() => ec.getErrorMap('x')).toThrow('ErrorConsumer is already done')
      expect(() => ec.remaining()).toThrow('ErrorConsumer is already done')
    })

    it('should log remaining errors to console.error', () => {
      const spy = jest.spyOn(console, 'error').mockImplementation(() => {})
      const err = makeCombinedError([
        {
          message: 'leftover',
          path: ['a'],
          extensions: { code: 'E' },
        } as unknown as GraphQLError,
      ])

      const ec = new ErrorConsumer(err)
      ec.done()
      expect(spy).toHaveBeenCalled()
      spy.mockRestore()
    })
  })
})

describe('useErrorConsumer', () => {
  it('should return an ErrorConsumer instance', () => {
    const ec = useErrorConsumer(undefined)
    expect(ec).toBeInstanceOf(ErrorConsumer)
    expect(ec.hasErrors()).toBe(false)
  })

  it('should create ErrorConsumer with provided error', () => {
    const err = makeCombinedError([
      {
        message: 'hook err',
        path: ['x'],
        extensions: { code: 'E', fieldID: 'f' },
      } as unknown as GraphQLError,
    ])

    const ec = useErrorConsumer(err)
    expect(ec.hasErrors()).toBe(true)
    expect(ec.getErrorByField('f')).toBe('hook err')
  })
})
