import { GraphQLError } from 'graphql'
import {
  splitErrorsByPath,
  nonFieldErrors,
  fieldErrors,
  allErrors,
  errorsByPath,
} from './errutil'
import type { ApolloError } from '@apollo/client'
import type { CombinedError } from 'urql'

// Helper to build a minimal ApolloError-like object
function makeApolloError(opts: {
  graphQLErrors?: Partial<GraphQLError>[]
  message?: string
}): ApolloError {
  return {
    graphQLErrors: (opts.graphQLErrors as GraphQLError[]) ?? [],
    message: opts.message ?? '',
  } as unknown as ApolloError
}

describe('splitErrorsByPath', () => {
  it('should split errors by path', () => {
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

  it('should return empty arrays for null/undefined', () => {
    const [known, other] = splitErrorsByPath(null, ['foo'])
    expect(known).toEqual([])
    expect(other).toEqual([])
  })

  it('should return empty arrays for undefined', () => {
    const [known, other] = splitErrorsByPath(undefined, ['foo'])
    expect(known).toEqual([])
    expect(other).toEqual([])
  })

  it('should put non-known errors into otherErrors', () => {
    const resp = [
      {
        message: 'unknown',
        // no path or extensions matching known codes
      },
    ] as unknown as GraphQLError[]

    const [known, other] = splitErrorsByPath(resp, ['foo'])
    expect(known).toHaveLength(0)
    expect(other).toHaveLength(1)
    expect(other[0].message).toBe('unknown')
  })

  it('should put non-matching paths into otherErrors', () => {
    const resp = [
      {
        message: 'unmatched',
        path: ['unmatched', 'path'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      },
    ] as unknown as GraphQLError[]

    const [known, other] = splitErrorsByPath(resp, ['foo.bar'])
    expect(known).toHaveLength(0)
    expect(other).toHaveLength(1)
  })

  it('should support wildcard path matching', () => {
    const resp = [
      {
        message: 'wildcard match',
        path: ['mutation', 'createService', 'dest', 'type'],
        extensions: { code: 'INVALID_INPUT_VALUE' },
      },
    ] as unknown as GraphQLError[]

    const [known, other] = splitErrorsByPath(resp, ['*.dest.type'])
    expect(known).toHaveLength(1)
    expect(known[0].message).toBe('wildcard match')
    expect(other).toHaveLength(0)
  })

  it('should handle CombinedError input', () => {
    const err = {
      graphQLErrors: [
        {
          message: 'combined',
          path: ['a'],
          extensions: { code: 'INVALID_INPUT_VALUE' },
        },
      ],
    } as unknown as CombinedError

    const [known, other] = splitErrorsByPath(err, ['a'])
    expect(known).toHaveLength(1)
    expect(other).toHaveLength(0)
  })
})

describe('nonFieldErrors', () => {
  it('should return empty array for no error', () => {
    expect(nonFieldErrors(undefined)).toEqual([])
  })

  it('should return the error itself if no graphQLErrors', () => {
    const err = makeApolloError({ message: 'network error' })
    ;((err as unknown) as Record<string, unknown>).graphQLErrors = []
    const result = nonFieldErrors(err)
    expect(result).toHaveLength(1)
    expect(result[0].message).toBe('network error')
  })

  it('should filter out field errors', () => {
    const err = makeApolloError({
      graphQLErrors: [
        {
          message: 'field err',
          extensions: { isFieldError: true, fieldName: 'name' },
        },
        {
          message: 'non-field err',
          extensions: {},
        },
      ],
    })
    const result = nonFieldErrors(err)
    expect(result).toHaveLength(1)
    expect(result[0].message).toBe('non-field err')
  })

  it('should filter out multi-field errors', () => {
    const err = makeApolloError({
      graphQLErrors: [
        {
          message: 'multi-field err',
          extensions: {
            isMultiFieldError: true,
            fieldErrors: [{ fieldName: 'a', message: 'x' }],
          },
        },
        {
          message: 'regular err',
          extensions: {},
        },
      ],
    })
    const result = nonFieldErrors(err)
    expect(result).toHaveLength(1)
    expect(result[0].message).toBe('regular err')
  })

  it('should return errors with no extensions', () => {
    const err = makeApolloError({
      graphQLErrors: [
        {
          message: 'no ext',
        },
      ],
    })
    const result = nonFieldErrors(err)
    expect(result).toHaveLength(1)
    expect(result[0].message).toBe('no ext')
  })
})

describe('fieldErrors', () => {
  it('should return empty array for no error', () => {
    expect(fieldErrors(undefined)).toEqual([])
  })

  it('should return empty array for no graphQLErrors', () => {
    const err = { graphQLErrors: undefined } as unknown as ApolloError
    expect(fieldErrors(err)).toEqual([])
  })

  it('should extract single field errors', () => {
    const err = makeApolloError({
      graphQLErrors: [
        {
          message: 'invalid name',
          path: ['createUser'],
          extensions: {
            isFieldError: true,
            fieldName: 'user_name',
          },
        },
      ],
    })
    const result = fieldErrors(err)
    expect(result).toHaveLength(1)
    expect(result[0].field).toBe('userName')
    expect(result[0].message).toBe('invalid name')
  })

  it('should extract multi-field errors', () => {
    const err = makeApolloError({
      graphQLErrors: [
        {
          message: 'multi',
          path: ['createUser'],
          extensions: {
            isMultiFieldError: true,
            fieldErrors: [
              { fieldName: 'first_name', message: 'too short' },
              { fieldName: 'email_address', message: 'invalid' },
            ],
          },
        },
      ],
    })
    const result = fieldErrors(err)
    expect(result).toHaveLength(2)
    expect(result[0].field).toBe('firstName')
    expect(result[0].message).toBe('too short')
    expect(result[1].field).toBe('emailAddress')
    expect(result[1].message).toBe('invalid')
  })

  it('should strip details from message', () => {
    const err = makeApolloError({
      graphQLErrors: [
        {
          message: 'invalid value; key=val',
          path: ['m'],
          extensions: {
            isFieldError: true,
            fieldName: 'test',
          },
        },
      ],
    })
    const result = fieldErrors(err)
    expect(result[0].message).toBe('invalid value')
    expect(result[0].details).toEqual({ key: 'val' })
  })

  it('should parse multiple details', () => {
    const err = makeApolloError({
      graphQLErrors: [
        {
          message: 'err; a=1; b=2',
          path: ['m'],
          extensions: {
            isFieldError: true,
            fieldName: 'test',
          },
        },
      ],
    })
    const result = fieldErrors(err)
    expect(result[0].details).toEqual({ a: '1', b: '2' })
  })

  it('should handle details with equals in value', () => {
    const err = makeApolloError({
      graphQLErrors: [
        {
          message: 'err; key=val=ue',
          path: ['m'],
          extensions: {
            isFieldError: true,
            fieldName: 'test',
          },
        },
      ],
    })
    const result = fieldErrors(err)
    expect(result[0].details).toEqual({ key: 'val=ue' })
  })

  it('should map dotted field names with camelCase', () => {
    const err = makeApolloError({
      graphQLErrors: [
        {
          message: 'bad',
          path: ['m'],
          extensions: {
            isFieldError: true,
            fieldName: 'parent_field.child_id',
          },
        },
      ],
    })
    const result = fieldErrors(err)
    expect(result[0].field).toBe('parentField.childID')
  })

  it('should ignore non-field errors', () => {
    const err = makeApolloError({
      graphQLErrors: [
        {
          message: 'not a field error',
          extensions: {},
        },
      ],
    })
    expect(fieldErrors(err)).toEqual([])
  })
})

describe('allErrors', () => {
  it('should return empty array for no error', () => {
    expect(allErrors(undefined)).toEqual([])
  })

  it('should combine field and non-field errors', () => {
    const err = makeApolloError({
      graphQLErrors: [
        {
          message: 'field err',
          path: ['m'],
          extensions: {
            isFieldError: true,
            fieldName: 'name',
          },
        },
        {
          message: 'non-field err',
          extensions: {},
        },
      ],
    })
    const result = allErrors(err)
    expect(result).toHaveLength(2)
    const messages = result.map((e) => e.message)
    expect(messages).toContain('field err')
    expect(messages).toContain('non-field err')
  })
})

describe('errorsByPath', () => {
  it('should group errors by path', () => {
    const err = makeApolloError({
      graphQLErrors: [
        {
          message: 'err1',
          path: ['mutation', 'createUser'],
          extensions: {
            isFieldError: true,
            fieldName: 'name',
          },
        },
        {
          message: 'err2',
          path: ['mutation', 'createUser'],
          extensions: {
            isFieldError: true,
            fieldName: 'email',
          },
        },
        {
          message: 'err3',
          path: ['mutation', 'updateUser'],
          extensions: {
            isFieldError: true,
            fieldName: 'phone',
          },
        },
      ],
    })
    const result = errorsByPath(err)
    expect(Object.keys(result)).toHaveLength(2)
    expect(result['mutation.createUser']).toHaveLength(2)
    expect(result['mutation.updateUser']).toHaveLength(1)
  })

  it('should group non-field errors under empty string key', () => {
    const err = makeApolloError({
      graphQLErrors: [
        {
          message: 'generic',
          extensions: {},
        },
      ],
    })
    const result = errorsByPath(err)
    expect(result['']).toHaveLength(1)
    expect(result[''][0].message).toBe('generic')
  })
})
