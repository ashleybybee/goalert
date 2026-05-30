import toTitleCase from './toTitleCase'

describe('toTitleCase', () => {
  it('should capitalize the first letter of each word', () => {
    expect(toTitleCase('hello world')).toBe('Hello World')
  })

  it('should handle single word', () => {
    expect(toTitleCase('hello')).toBe('Hello')
  })

  it('should handle empty string', () => {
    expect(toTitleCase('')).toBe('')
  })

  it('should handle already title-cased strings', () => {
    expect(toTitleCase('Hello World')).toBe('Hello World')
  })

  it('should handle all-uppercase strings', () => {
    expect(toTitleCase('HELLO WORLD')).toBe('HELLO WORLD')
  })

  it('should handle mixed case', () => {
    expect(toTitleCase('hELLO wORLD')).toBe('HELLO WORLD')
  })

  it('should handle strings with hyphens', () => {
    expect(toTitleCase('on-call schedule')).toBe('On-call Schedule')
  })

  it('should handle strings with numbers', () => {
    expect(toTitleCase('alert 123')).toBe('Alert 123')
  })

  it('should handle strings with underscores', () => {
    expect(toTitleCase('hello_world test')).toBe('Hello_world Test')
  })

  it('should handle multiple spaces', () => {
    expect(toTitleCase('hello  world')).toBe('Hello  World')
  })
})
