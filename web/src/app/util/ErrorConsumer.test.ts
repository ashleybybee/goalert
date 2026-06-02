/**
 * @jest-environment jsdom
 */
/* global jest */
import { CombinedError } from 'urql'
import { GraphQLError } from 'graphql'
import { ErrorConsumer, useErrorConsumer } from './ErrorConsumer'

function makeCombinedError(
  graphQLErrors?: GraphQLError[],
  networkError?: Error,
): CombinedError {
  return new CombinedError({
    graphQLErrors: graphQLErrors || [],
    networkError,
  })
}

function makeGraphQLError(
  message: string,
  opts?: {
    path?: ReadonlyArray<string | number>
    extensions?: Record<string, unknown>
  },
): GraphQLError {
  return new GraphQLError(message, {
    path: opts?.path,
    extensions: opts?.extensions,
  })
}

describe('ErrorConsumer', () => {
  describe('constructor', () => {
    it('should create with no errors', () => {
      const ec = new ErrorConsumer()
      expect(ec.hasErrors()).toBe(false)
      expect(ec.hadErrors).toBe(false)
    })

    it('should create with null', () => {
      const ec = new ErrorConsumer(null)
      expect(ec.hasErrors()).toBe(false)
    })

    it('should create with undefined', () => {
      const ec = new ErrorConsumer(undefined)
      expect(ec.hasErrors()).toBe(false)
    })
  })

  describe('append', () => {
    it('should handle null/undefined gracefully', () => {
      const ec = new ErrorConsumer()
      ec.append(null)
      ec.append(undefined)
      expect(ec.hasErrors()).toBe(false)
    })

    it('should capture network errors', () => {
      const err = makeCombinedError([], new Error('network down'))
      const ec = new ErrorConsumer(err)
      expect(ec.hasErrors()).toBe(true)
      expect(ec.hadErrors).toBe(true)
    })

    it('should capture graphQL errors', () => {
      const gqlErr = makeGraphQLError('bad request', {
        path: ['mutation', 'createUser'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      expect(ec.hasErrors()).toBe(true)
    })

    it('should capture legacy field errors', () => {
      const gqlErr = makeGraphQLError('field is invalid', {
        path: ['mutation'],
        extensions: { isFieldError: true, fieldName: 'name' },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      expect(ec.hasErrors()).toBe(true)
      expect(ec.getErrorByField('name')).toBe('field is invalid')
    })

    it('should capture legacy multi-field errors', () => {
      const gqlErr = makeGraphQLError('multi', {
        path: ['mutation'],
        extensions: {
          isMultiFieldError: true,
          fieldErrors: [
            { fieldName: 'email', message: 'invalid email' },
            { fieldName: 'phone', message: 'invalid phone' },
          ],
        },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByField('email')).toBe('invalid email')
      expect(ec.getErrorByField('phone')).toBe('invalid phone')
    })

    it('should handle generic CombinedError with only message', () => {
      // CombinedError with no graphQLErrors and no networkError but with a message
      const err = new CombinedError({ graphQLErrors: [] })
      const ec = new ErrorConsumer()
      ec.append(err)
      // no errors since there are no graphql or network errors
      expect(ec.hasErrors()).toBe(false)
    })

    it('should return this for chaining', () => {
      const ec = new ErrorConsumer()
      const result = ec.append(null)
      expect(result).toBe(ec)
    })
  })

  describe('getErrorByField', () => {
    it('should return undefined when no matching field', () => {
      const gqlErr = makeGraphQLError('err', {
        path: ['mutation'],
        extensions: { isFieldError: true, fieldName: 'name' },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByField('other')).toBeUndefined()
    })

    it('should consume the error (not return it twice)', () => {
      const gqlErr = makeGraphQLError('err', {
        path: ['mutation'],
        extensions: { isFieldError: true, fieldName: 'name' },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByField('name')).toBe('err')
      expect(ec.getErrorByField('name')).toBeUndefined()
    })

    it('should match by RegExp', () => {
      const gqlErr = makeGraphQLError('regex match', {
        path: ['mutation'],
        extensions: { isFieldError: true, fieldName: 'userName' },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByField(/^user/)).toBe('regex match')
    })
  })

  describe('getErrorByPath', () => {
    it('should return error by exact path', () => {
      const gqlErr = makeGraphQLError('path err', {
        path: ['mutation', 'createUser'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByPath('mutation.createUser')).toBe('path err')
    })

    it('should return undefined for non-matching path', () => {
      const gqlErr = makeGraphQLError('path err', {
        path: ['mutation', 'createUser'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByPath('mutation.deleteUser')).toBeUndefined()
    })

    it('should match path by RegExp', () => {
      const gqlErr = makeGraphQLError('regex path', {
        path: ['mutation', 'createUser'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByPath(/createUser$/)).toBe('regex path')
    })

    it('should consume error on retrieval', () => {
      const gqlErr = makeGraphQLError('consumed', {
        path: ['query', 'user'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      expect(ec.getErrorByPath('query.user')).toBe('consumed')
      expect(ec.getErrorByPath('query.user')).toBeUndefined()
    })
  })

  describe('getErrorMap', () => {
    it('should return a map of field errors at a path', () => {
      const gqlErrors = [
        makeGraphQLError('bad email', {
          path: ['mutation', 'update'],
          extensions: {
            code: 'INVALID_DEST_FIELD_VALUE',
            fieldID: 'email',
          },
        }),
        makeGraphQLError('bad phone', {
          path: ['mutation', 'update'],
          extensions: {
            code: 'INVALID_DEST_FIELD_VALUE',
            fieldID: 'phone',
          },
        }),
      ]
      const err = makeCombinedError(gqlErrors)
      const ec = new ErrorConsumer(err)
      const errMap = ec.getErrorMap('mutation.update')
      expect(errMap).toEqual({
        email: 'bad email',
        phone: 'bad phone',
      })
    })

    it('should skip errors without fieldID', () => {
      const gqlErr = makeGraphQLError('no field', {
        path: ['mutation', 'update'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      const errMap = ec.getErrorMap('mutation.update')
      expect(errMap).toEqual({})
    })

    it('should match path by RegExp', () => {
      const gqlErr = makeGraphQLError('regex', {
        path: ['mutation', 'update'],
        extensions: {
          code: 'INVALID_DEST_FIELD_VALUE',
          fieldID: 'name',
        },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      const errMap = ec.getErrorMap(/update$/)
      expect(errMap).toEqual({ name: 'regex' })
    })
  })

  describe('remaining', () => {
    it('should return all unconsumed errors as messages', () => {
      const gqlErrors = [
        makeGraphQLError('err1', {
          path: ['a'],
          extensions: { code: 'INVALID_INPUT_VALUE' },
        }),
        makeGraphQLError('err2', {
          path: ['b'],
          extensions: { code: 'INVALID_INPUT_VALUE' },
        }),
      ]
      const err = makeCombinedError(gqlErrors)
      const ec = new ErrorConsumer(err)
      const remaining = ec.remaining()
      expect(remaining).toContain('err1')
      expect(remaining).toContain('err2')
    })

    it('should mark consumer as done', () => {
      const ec = new ErrorConsumer()
      ec.remaining()
      expect(() => ec.remaining()).toThrow('ErrorConsumer is already done')
    })

    it('should not include consumed errors', () => {
      const gqlErr = makeGraphQLError('consumed', {
        path: ['a'],
        extensions: {
          code: 'INVALID_DEST_FIELD_VALUE',
          fieldID: 'name',
        },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      ec.getErrorByField('name')
      expect(ec.remaining()).toHaveLength(0)
    })
  })

  describe('remainingLegacy', () => {
    it('should return errors as objects with message key', () => {
      const gqlErr = makeGraphQLError('legacy', {
        path: ['a'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      const legacy = ec.remainingLegacy()
      expect(legacy).toEqual([{ message: 'legacy' }])
    })
  })

  describe('remainingLegacyCallback', () => {
    it('should return a function that returns legacy errors', () => {
      const gqlErr = makeGraphQLError('cb', {
        path: ['a'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      const cb = ec.remainingLegacyCallback()
      expect(typeof cb).toBe('function')
      const result = cb()
      expect(result).toEqual([{ message: 'cb' }])
    })

    it('should memoize the result', () => {
      const gqlErr = makeGraphQLError('memo', {
        path: ['a'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      const cb = ec.remainingLegacyCallback()
      const first = cb()
      const second = cb()
      expect(first).toBe(second)
    })
  })

  describe('done', () => {
    it('should log remaining errors and mark as done', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
      const gqlErr = makeGraphQLError('done err', {
        path: ['a'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      })
      const err = makeCombinedError([gqlErr])
      const ec = new ErrorConsumer(err)
      ec.done()
      expect(consoleSpy).toHaveBeenCalledWith('done err')
      consoleSpy.mockRestore()
    })

    it('should throw if called twice', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
      const ec = new ErrorConsumer()
      ec.done()
      expect(() => ec.done()).toThrow('ErrorConsumer is already done')
      consoleSpy.mockRestore()
    })
  })

  describe('doneCheck guard', () => {
    it('should throw on getErrorByField after done', () => {
      const ec = new ErrorConsumer()
      ec.remaining()
      expect(() => ec.getErrorByField('x')).toThrow(
        'ErrorConsumer is already done',
      )
    })

    it('should throw on getErrorByPath after done', () => {
      const ec = new ErrorConsumer()
      ec.remaining()
      expect(() => ec.getErrorByPath('x')).toThrow(
        'ErrorConsumer is already done',
      )
    })

    it('should throw on getErrorMap after done', () => {
      const ec = new ErrorConsumer()
      ec.remaining()
      expect(() => ec.getErrorMap('x')).toThrow('ErrorConsumer is already done')
    })
  })

  describe('useErrorConsumer', () => {
    it('should return an ErrorConsumer instance', () => {
      const ec = useErrorConsumer(null)
      expect(ec).toBeInstanceOf(ErrorConsumer)
      expect(ec.hasErrors()).toBe(false)
    })

    it('should wrap a CombinedError', () => {
      const err = makeCombinedError([], new Error('net err'))
      const ec = useErrorConsumer(err)
      expect(ec.hasErrors()).toBe(true)
    })
  })
})
