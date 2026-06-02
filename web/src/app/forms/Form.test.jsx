/**
 * @jest-environment jsdom
 */
/* global jest */
import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom'
import { Form } from './Form'
import { FormContainer } from './FormContainer'
import { FormField } from './FormField'

function TextField(props) {
  const { error, InputLabelProps, ...rest } = props
  return <input data-testid={rest.name} {...rest} />
}

function submitForm(container) {
  fireEvent.submit(container.querySelector('form'))
}

describe('Form', () => {
  it('should render children', () => {
    render(
      <Form onSubmit={() => {}}>
        <span data-testid='child'>Hello</span>
      </Form>,
    )
    expect(screen.getByTestId('child')).toBeInTheDocument()
  })

  it('should call onSubmit with isValid=true when no containers', () => {
    const onSubmit = jest.fn((e) => e.preventDefault())
    const { container } = render(
      <Form onSubmit={onSubmit}>
        <button type='submit'>Submit</button>
      </Form>,
    )
    submitForm(container)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0][1]).toBe(true)
  })

  it('should call onSubmit with isValid=true when all fields are valid', () => {
    const onSubmit = jest.fn((e) => e.preventDefault())
    const { container } = render(
      <Form onSubmit={onSubmit}>
        <FormContainer value={{ name: 'test' }}>
          <FormField component={TextField} name='name' />
        </FormContainer>
      </Form>,
    )
    submitForm(container)
    expect(onSubmit).toHaveBeenCalledWith(expect.anything(), true)
  })

  it('should call onSubmit with isValid=false when required field is empty', () => {
    const onSubmit = jest.fn((e) => e.preventDefault())
    const { container } = render(
      <Form onSubmit={onSubmit}>
        <FormContainer value={{ name: '' }}>
          <FormField component={TextField} name='name' required />
        </FormContainer>
      </Form>,
    )
    submitForm(container)
    expect(onSubmit).toHaveBeenCalledWith(expect.anything(), false)
  })

  it('should call onSubmit with isValid=false when custom validation fails', () => {
    const onSubmit = jest.fn((e) => e.preventDefault())
    const validate = () => new Error('bad')
    const { container } = render(
      <Form onSubmit={onSubmit}>
        <FormContainer value={{ num: 'abc' }}>
          <FormField component={TextField} name='num' validate={validate} />
        </FormContainer>
      </Form>,
    )
    submitForm(container)
    expect(onSubmit).toHaveBeenCalledWith(expect.anything(), false)
  })

  it('should pass disabled prop via context', () => {
    render(
      <Form disabled onSubmit={() => {}}>
        <FormContainer value={{ name: '' }}>
          <FormField component={TextField} name='name' />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByTestId('name')).toBeDisabled()
  })

  it('should handle multiple FormContainers and validate all', () => {
    const onSubmit = jest.fn((e) => e.preventDefault())
    const { container } = render(
      <Form onSubmit={onSubmit}>
        <FormContainer value={{ a: 'ok' }}>
          <FormField component={TextField} name='a' />
        </FormContainer>
        <FormContainer value={{ b: '' }}>
          <FormField component={TextField} name='b' required />
        </FormContainer>
      </Form>,
    )
    submitForm(container)
    expect(onSubmit).toHaveBeenCalledWith(expect.anything(), false)
  })

  it('should unregister submit check when FormContainer unmounts', () => {
    const onSubmit = jest.fn((e) => e.preventDefault())
    const { container, rerender } = render(
      <Form onSubmit={onSubmit}>
        <FormContainer value={{ a: '' }}>
          <FormField component={TextField} name='a' required />
        </FormContainer>
      </Form>,
    )

    // re-render without the container
    rerender(
      <Form onSubmit={onSubmit}>
        <span />
      </Form>,
    )

    submitForm(container)
    expect(onSubmit).toHaveBeenCalledWith(expect.anything(), true)
  })
})
