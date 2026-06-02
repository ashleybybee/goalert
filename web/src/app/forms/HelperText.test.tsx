/**
 * @jest-environment jsdom
 */
import React from 'react'
import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import { HelperText } from './HelperText'

describe('HelperText', () => {
  it('should render nothing meaningful when no props provided', () => {
    const { container } = render(<HelperText />)
    // Only renders an empty FormHelperText wrapper
    expect(container.textContent).toBe('')
  })

  it('should render hint text', () => {
    render(<HelperText hint='This is a hint' />)
    expect(screen.getByText('This is a hint')).toBeInTheDocument()
  })

  it('should render error text with first letter capitalized', () => {
    render(<HelperText error='something went wrong' />)
    expect(screen.getByText('Something went wrong')).toBeInTheDocument()
  })

  it('should render error over hint when both provided', () => {
    render(<HelperText error='bad input' hint='some help' />)
    expect(screen.getByText('Bad input')).toBeInTheDocument()
    expect(screen.queryByText('some help')).not.toBeInTheDocument()
  })

  it('should render error as link when errorURL is provided', () => {
    render(<HelperText error='click here' errorURL='/help/error' />)
    const link = screen.getByText('Click here')
    expect(link.closest('a')).toHaveAttribute('href', '/help/error')
  })

  it('should render hint as link when hintURL is provided', () => {
    render(<HelperText hint='learn more' hintURL='/docs' />)
    const link = screen.getByText('learn more')
    expect(link.closest('a')).toHaveAttribute('href', '/docs')
  })

  it('should render character count when maxLength is provided', () => {
    render(<HelperText hint='type something' maxLength={100} value='hello' />)
    expect(screen.getByText('type something')).toBeInTheDocument()
    expect(screen.getByText('5/100')).toBeInTheDocument()
  })

  it('should render 0 char count when value is undefined', () => {
    render(<HelperText hint='info' maxLength={50} />)
    expect(screen.getByText('0/50')).toBeInTheDocument()
  })

  it('should render error with character count', () => {
    render(<HelperText error='too long' maxLength={10} value='way too long' />)
    expect(screen.getByText('Too long')).toBeInTheDocument()
    expect(screen.getByText('12/10')).toBeInTheDocument()
  })

  it('should render multiline error with monospace style', () => {
    const { container } = render(<HelperText error={'line one\nline two'} />)
    const span = container.querySelector('span[style]')
    expect(span).toBeInTheDocument()
    expect(span).toHaveStyle({
      whiteSpace: 'pre-wrap',
      fontFamily: 'monospace',
    })
  })

  it('should not render monospace for single-line errors', () => {
    const { container } = render(<HelperText error='single line' />)
    // No styled span wrapping single-line errors
    const styledSpans = container.querySelectorAll('span[style*="monospace"]')
    expect(styledSpans).toHaveLength(0)
  })
})
