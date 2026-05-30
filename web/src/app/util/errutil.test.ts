import { GraphQLError } from 'graphql'
import { ApolloError } from '@apollo/client'
import { CombinedError } from 'urql'
import {
  nonFieldErrors,
  fieldErrors,
  allErrors,
  errorsByPath,
  splitErrorsByPath,
} from './errutil'

// Helper to build a minimal CombinedError-like object
function makeCombinedError(graphQLErrors: GraphQLError[]): CombinedError {
  return { graphQLErrors } as unknown as CombinedError
}

// Helper to build a minimal ApolloError-like object
function makeApolloError(graphQLErrors: GraphQLError[]): ApolloError {
  return {
    graphQLErrors,
    message: graphQLErrors.map((e) => e.message).join('; '),
    name: 'ApolloError',
  } as unknown as ApolloError
}

describe('splitErrorsByPath', () => {
  it('should return empty arrays for null/undefined', () => {
    expect(splitErrorsByPath(null, [])).toEqual([[], []])
    expect(splitErrorsByPath(undefined, [])).toEqual([[], []])
  })

  it('should split errors by exact path', () => {
    const resp = [
      {
        message: 'test1',
        path: ['foo', 'bar', 'dest', 'type'],
        extensions: {
          code: 'INVALID_INPUT_VALUE',
        },
      },
      {
        message: 'test2',
        path: ['foo', 'bar', 'dest', 'values', 'example-field'],
        extensions: {
          code: 'INVALID_INPUT_VALUE',
        },
      },
    ] as unknown as GraphQLError[]

    const [inputFieldErrors, otherErrors] = splitErrorsByPath(resp, [
      'foo.bar.dest.type',
      'foo.bar.dest.values.example-field',
    ])

    expect(inputFieldErrors).toHaveLength(2)
    expect(inputFieldErrors[0].message).toEqual('test1')
    expect(inputFieldErrors[0].path.join('.')).toEqual('foo.bar.dest.type')
    expect(inputFieldErrors[1].message).toEqual('test2')
    expect(inputFieldErrors[1].path.join('.')).toEqual(
      'foo.bar.dest.values.example-field',
    )
    expect(otherErrors).toHaveLength(0)
  })

  it('should put non-matching known errors in otherErrors', () => {
    const resp = [
      {
        message: 'matched',
        path: ['a', 'b'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      },
      {
        message: 'not-matched',
        path: ['x', 'y'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      },
    ] as unknown as GraphQLError[]

    const [known, other] = splitErrorsByPath(resp, ['a.b'])
    expect(known).toHaveLength(1)
    expect(known[0].message).toBe('matched')
    expect(other).toHaveLength(1)
    expect(other[0].message).toBe('not-matched')
  })

  it('should put non-known errors in otherErrors', () => {
    const resp = [{ message: 'plain error' }] as unknown as GraphQLError[]

    const [known, other] = splitErrorsByPath(resp, ['any.path'])
    expect(known).toHaveLength(0)
    expect(other).toHaveLength(1)
    expect(other[0].message).toBe('plain error')
  })

  it('should support wildcard path matching', () => {
    const resp = [
      {
        message: 'wildcard-match',
        path: ['foo', 'bar', 'dest', 'type'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      },
    ] as unknown as GraphQLError[]

    const [known, other] = splitErrorsByPath(resp, ['*.dest.type'])
    expect(known).toHaveLength(1)
    expect(known[0].message).toBe('wildcard-match')
    expect(other).toHaveLength(0)
  })

  it('should handle CombinedError input', () => {
    const err = makeCombinedError([
      {
        message: 'gql-err',
        path: ['mutation', 'field'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      } as unknown as GraphQLError,
    ])

    const [known, other] = splitErrorsByPath(err, ['mutation.field'])
    expect(known).toHaveLength(1)
    expect(other).toHaveLength(0)
  })
})

describe('nonFieldErrors', () => {
  it('should return empty array for undefined', () => {
    expect(nonFieldErrors()).toEqual([])
    expect(nonFieldErrors(undefined)).toEqual([])
  })

  it('should return the error itself when no graphQLErrors', () => {
    const err = makeApolloError([])
    const result = nonFieldErrors(err)
    expect(result).toHaveLength(1)
    expect(result[0]).toBe(err)
  })

  it('should return error itself when graphQLErrors is empty', () => {
    const err = { message: 'network fail' } as unknown as ApolloError
    const result = nonFieldErrors(err)
    expect(result).toHaveLength(1)
    expect(result[0]).toBe(err)
  })

  it('should filter out field errors', () => {
    const err = makeApolloError([
      {
        message: 'field err',
        extensions: { isFieldError: true, fieldName: 'name' },
      } as unknown as GraphQLError,
      {
        message: 'general err',
        extensions: {},
      } as unknown as GraphQLError,
    ])

    const result = nonFieldErrors(err)
    expect(result).toHaveLength(1)
    expect(result[0].message).toBe('general err')
  })

  it('should filter out multi-field errors', () => {
    const err = makeApolloError([
      {
        message: 'multi err',
        extensions: {
          isMultiFieldError: true,
          fieldErrors: [{ fieldName: 'a', message: 'bad a' }],
        },
      } as unknown as GraphQLError,
    ])

    const result = nonFieldErrors(err)
    expect(result).toHaveLength(0)
  })

  it('should return errors with no extensions', () => {
    const err = makeApolloError([
      { message: 'no ext' } as unknown as GraphQLError,
    ])

    const result = nonFieldErrors(err)
    expect(result).toHaveLength(1)
    expect(result[0].message).toBe('no ext')
  })
})

describe('fieldErrors', () => {
  it('should return empty array for undefined', () => {
    expect(fieldErrors()).toEqual([])
    expect(fieldErrors(undefined)).toEqual([])
  })

  it('should return empty array when no graphQLErrors', () => {
    const err = { message: 'oops' } as unknown as ApolloError
    expect(fieldErrors(err)).toEqual([])
  })

  it('should parse single field error', () => {
    const err = makeApolloError([
      {
        message: 'must be valid',
        path: ['createUser'],
        extensions: {
          isFieldError: true,
          fieldName: 'user_name',
        },
      } as unknown as GraphQLError,
    ])

    const result = fieldErrors(err)
    expect(result).toHaveLength(1)
    expect(result[0].field).toBe('userName')
    expect(result[0].message).toBe('must be valid')
    expect(result[0].path).toEqual(['createUser'])
  })

  it('should parse multi-field errors', () => {
    const err = makeApolloError([
      {
        message: 'validation failed',
        path: ['updateService'],
        extensions: {
          isMultiFieldError: true,
          fieldErrors: [
            { fieldName: 'service_name', message: 'too short' },
            {
              fieldName: 'description',
              message: 'invalid; key=value',
            },
          ],
        },
      } as unknown as GraphQLError,
    ])

    const result = fieldErrors(err)
    expect(result).toHaveLength(2)
    expect(result[0].field).toBe('serviceName')
    expect(result[0].message).toBe('too short')
    expect(result[1].field).toBe('description')
    expect(result[1].message).toBe('invalid')
    expect(result[1].details).toEqual({ key: 'value' })
  })

  it('should strip message details and parse them', () => {
    const err = makeApolloError([
      {
        message: 'bad input; min=3; max=255',
        path: ['create'],
        extensions: {
          isFieldError: true,
          fieldName: 'input_field',
        },
      } as unknown as GraphQLError,
    ])

    const result = fieldErrors(err)
    expect(result).toHaveLength(1)
    expect(result[0].message).toBe('bad input')
    expect(result[0].details).toEqual({ min: '3', max: '255' })
  })

  it('should handle dotted field names with camelCase conversion', () => {
    const err = makeApolloError([
      {
        message: 'required',
        path: ['op'],
        extensions: {
          isFieldError: true,
          fieldName: 'parent_id.child_name',
        },
      } as unknown as GraphQLError,
    ])

    const result = fieldErrors(err)
    expect(result).toHaveLength(1)
    expect(result[0].field).toBe('parentID.childName')
  })

  it('should skip non-field errors', () => {
    const err = makeApolloError([
      {
        message: 'general error',
        extensions: {},
      } as unknown as GraphQLError,
      {
        message: 'field error',
        path: ['x'],
        extensions: { isFieldError: true, fieldName: 'foo' },
      } as unknown as GraphQLError,
    ])

    const result = fieldErrors(err)
    expect(result).toHaveLength(1)
    expect(result[0].field).toBe('foo')
  })
})

describe('allErrors', () => {
  it('should return empty array for undefined', () => {
    expect(allErrors()).toEqual([])
    expect(allErrors(undefined)).toEqual([])
  })

  it('should combine non-field and field errors', () => {
    const err = makeApolloError([
      {
        message: 'general',
        extensions: {},
      } as unknown as GraphQLError,
      {
        message: 'field issue',
        path: ['op'],
        extensions: { isFieldError: true, fieldName: 'my_field' },
      } as unknown as GraphQLError,
    ])

    const result = allErrors(err)
    expect(result).toHaveLength(2)
    expect(result[0].message).toBe('general')
    expect(result[1].message).toBe('field issue')
  })
})

describe('errorsByPath', () => {
  it('should group errors by their path', () => {
    const err = makeApolloError([
      {
        message: 'err1',
        path: ['mutation', 'createUser'],
        extensions: { isFieldError: true, fieldName: 'name' },
      } as unknown as GraphQLError,
      {
        message: 'err2',
        path: ['mutation', 'createUser'],
        extensions: { isFieldError: true, fieldName: 'email' },
      } as unknown as GraphQLError,
      {
        message: 'err3',
        path: ['mutation', 'deleteUser'],
        extensions: { isFieldError: true, fieldName: 'id' },
      } as unknown as GraphQLError,
    ])

    const result = errorsByPath(err)
    expect(Object.keys(result)).toHaveLength(2)
    expect(result['mutation.createUser']).toHaveLength(2)
    expect(result['mutation.deleteUser']).toHaveLength(1)
  })

  it('should group non-field errors under empty path', () => {
    const err = makeApolloError([
      {
        message: 'no path',
        extensions: {},
      } as unknown as GraphQLError,
    ])

    const result = errorsByPath(err)
    expect(result['']).toHaveLength(1)
    expect(result[''][0].message).toBe('no path')
  })
})
