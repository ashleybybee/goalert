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

describe('FormContainer', () => {
  it('should render children', () => {
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{}}>
          <span data-testid='inner'>content</span>
        </FormContainer>
      </Form>,
    )
    expect(screen.getByTestId('inner')).toBeInTheDocument()
  })

  it('should pass value to FormField', () => {
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ name: 'hello' }}>
          <FormField component={TextField} name='name' />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByTestId('name')).toHaveValue('hello')
  })

  it('should call onChange when a field value changes', () => {
    const onChange = jest.fn()
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ name: '' }} onChange={onChange}>
          <FormField component={TextField} name='name' />
        </FormContainer>
      </Form>,
    )
    fireEvent.change(screen.getByTestId('name'), {
      target: { value: 'new' },
    })
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'new' }),
    )
  })

  it('should apply mapValue to transform value before passing to fields', () => {
    const mapValue = (v) => ({ ...v, name: v.name.toUpperCase() })
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ name: 'hello' }} mapValue={mapValue}>
          <FormField component={TextField} name='name' />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByTestId('name')).toHaveValue('HELLO')
  })

  it('should apply mapOnChangeValue on change', () => {
    const onChange = jest.fn()
    const mapOnChangeValue = (v) => ({ ...v, name: v.name + '!' })
    render(
      <Form onSubmit={() => {}}>
        <FormContainer
          value={{ name: '' }}
          onChange={onChange}
          mapOnChangeValue={mapOnChangeValue}
        >
          <FormField component={TextField} name='name' />
        </FormContainer>
      </Form>,
    )
    fireEvent.change(screen.getByTestId('name'), {
      target: { value: 'hi' },
    })
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'hi!' }),
    )
  })

  it('should disable fields when container is disabled', () => {
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ name: '' }} disabled>
          <FormField component={TextField} name='name' />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByTestId('name')).toBeDisabled()
  })

  it('should pass server errors to fields', () => {
    const errors = [{ field: 'name', message: 'server error' }]
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ name: '' }} errors={errors}>
          <FormField component={TextField} name='name' />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByText('Server error')).toBeInTheDocument()
  })

  it('should collect validation errors on submit', () => {
    const onSubmit = jest.fn((e) => e.preventDefault())
    const { container } = render(
      <Form onSubmit={onSubmit}>
        <FormContainer value={{ a: '', b: '' }}>
          <FormField component={TextField} name='a' required />
          <FormField component={TextField} name='b' required />
        </FormContainer>
      </Form>,
    )
    submitForm(container)
    expect(onSubmit).toHaveBeenCalledWith(expect.anything(), false)
  })

  it('should remove array index when removeFalseyIdxs is true and value is empty', () => {
    const onChange = jest.fn()
    render(
      <Form onSubmit={() => {}}>
        <FormContainer
          value={{ items: ['a', 'b', 'c'] }}
          onChange={onChange}
          removeFalseyIdxs
        >
          <FormField
            component={TextField}
            name='items[1]'
            fieldName='items[1]'
          />
        </FormContainer>
      </Form>,
    )
    fireEvent.change(screen.getByTestId('items[1]'), {
      target: { value: '' },
    })
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ items: ['a', 'c'] }),
    )
  })

  it('should pass validation when all required fields are filled', () => {
    const onSubmit = jest.fn((e) => e.preventDefault())
    const { container } = render(
      <Form onSubmit={onSubmit}>
        <FormContainer value={{ name: 'filled' }}>
          <FormField component={TextField} name='name' required />
        </FormContainer>
      </Form>,
    )
    submitForm(container)
    expect(onSubmit).toHaveBeenCalledWith(expect.anything(), true)
  })

  it('should handle nested field names with dot notation', () => {
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ user: { name: 'deep' } }}>
          <FormField
            component={TextField}
            name='user.name'
            fieldName='user.name'
          />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByTestId('user.name')).toHaveValue('deep')
  })
})
