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
  return (
    <div>
      {rest.label && <label htmlFor={rest.name}>{rest.label}</label>}
      <input id={rest.name} data-testid={rest.name} {...rest} />
    </div>
  )
}

function Checkbox(props) {
  const { error, InputLabelProps, ...rest } = props
  return <input type='checkbox' data-testid={rest.name} {...rest} />
}

function submitForm(container) {
  fireEvent.submit(container.querySelector('form'))
}

describe('FormField', () => {
  it('should render the provided component', () => {
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ foo: 'bar' }}>
          <FormField component={TextField} name='foo' />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByTestId('foo')).toBeInTheDocument()
    expect(screen.getByTestId('foo')).toHaveValue('bar')
  })

  it('should generate a label from the name using startCase', () => {
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ myField: '' }}>
          <FormField component={TextField} name='myField' />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByText('My Field')).toBeInTheDocument()
  })

  it('should use custom label when provided', () => {
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ foo: '' }}>
          <FormField component={TextField} name='foo' label='Custom Label' />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByText('Custom Label')).toBeInTheDocument()
  })

  it('should append (optional) to label when optionalLabels is set and field is not required', () => {
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ foo: '' }} optionalLabels>
          <FormField component={TextField} name='foo' label='Name' />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByText('Name (optional)')).toBeInTheDocument()
  })

  it('should not append (optional) when field is required', () => {
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ foo: 'x' }} optionalLabels>
          <FormField component={TextField} name='foo' label='Name' required />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByText('Name')).toBeInTheDocument()
    expect(screen.queryByText('Name (optional)')).not.toBeInTheDocument()
  })

  it('should validate required field as empty string', () => {
    const onSubmit = jest.fn((e) => e.preventDefault())
    const { container } = render(
      <Form onSubmit={onSubmit}>
        <FormContainer value={{ foo: '' }}>
          <FormField component={TextField} name='foo' required />
        </FormContainer>
      </Form>,
    )
    submitForm(container)
    expect(onSubmit).toHaveBeenCalledWith(expect.anything(), false)
    expect(screen.getByText('Required field.')).toBeInTheDocument()
  })

  it('should not mark boolean false as empty for required fields', () => {
    const onSubmit = jest.fn((e) => e.preventDefault())
    const { container } = render(
      <Form onSubmit={onSubmit}>
        <FormContainer value={{ toggle: false }}>
          <FormField component={Checkbox} name='toggle' required checkbox />
        </FormContainer>
      </Form>,
    )
    submitForm(container)
    expect(onSubmit).toHaveBeenCalledWith(expect.anything(), true)
  })

  it('should not mark number 0 as empty for required fields', () => {
    const onSubmit = jest.fn((e) => e.preventDefault())
    const { container } = render(
      <Form onSubmit={onSubmit}>
        <FormContainer value={{ count: 0 }}>
          <FormField
            component={TextField}
            name='count'
            required
            type='number'
          />
        </FormContainer>
      </Form>,
    )
    submitForm(container)
    expect(onSubmit).toHaveBeenCalledWith(expect.anything(), true)
  })

  it('should run custom validate function', () => {
    const onSubmit = jest.fn((e) => e.preventDefault())
    const validate = (val) =>
      /^\d+$/.test(val) ? null : new Error('Only numbers allowed.')
    const { container } = render(
      <Form onSubmit={onSubmit}>
        <FormContainer value={{ num: 'abc' }}>
          <FormField component={TextField} name='num' validate={validate} />
        </FormContainer>
      </Form>,
    )
    submitForm(container)
    expect(onSubmit).toHaveBeenCalledWith(expect.anything(), false)
    expect(screen.getByText('Only numbers allowed.')).toBeInTheDocument()
  })

  it('should use fieldName instead of name when provided', () => {
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ real: 'value' }}>
          <FormField component={TextField} name='display' fieldName='real' />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByTestId('display')).toHaveValue('value')
  })

  it('should use render prop instead of component', () => {
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ foo: 'bar' }}>
          <FormField
            name='foo'
            render={(fieldProps) => (
              <input data-testid='custom' value={fieldProps.value} readOnly />
            )}
          />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByTestId('custom')).toHaveValue('bar')
  })

  it('should apply mapValue to transform the field value', () => {
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ foo: 'bar' }}>
          <FormField
            component={TextField}
            name='foo'
            mapValue={(v) => v.toUpperCase()}
          />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByTestId('foo')).toHaveValue('BAR')
  })

  it('should clamp numeric values within min/max on change', () => {
    const onChange = jest.fn()
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ num: '5' }} onChange={onChange}>
          <FormField
            component={TextField}
            name='num'
            type='number'
            min={0}
            max={10}
          />
        </FormContainer>
      </Form>,
    )
    fireEvent.change(screen.getByTestId('num'), {
      target: { value: '15' },
    })
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ num: 10 }))
  })

  it('should clamp numeric values at min on change', () => {
    const onChange = jest.fn()
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ num: '5' }} onChange={onChange}>
          <FormField
            component={TextField}
            name='num'
            type='number'
            min={0}
            max={10}
          />
        </FormContainer>
      </Form>,
    )
    fireEvent.change(screen.getByTestId('num'), {
      target: { value: '-5' },
    })
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ num: 0 }))
  })

  it('should parse float when float prop is set', () => {
    const onChange = jest.fn()
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ num: '5' }} onChange={onChange}>
          <FormField component={TextField} name='num' type='number' float />
        </FormContainer>
      </Form>,
    )
    fireEvent.change(screen.getByTestId('num'), {
      target: { value: '3.14' },
    })
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ num: 3.14 }),
    )
  })

  it('should handle checkbox mode', () => {
    const onChange = jest.fn()
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ agree: false }} onChange={onChange}>
          <FormField component={Checkbox} name='agree' checkbox />
        </FormContainer>
      </Form>,
    )
    fireEvent.click(screen.getByTestId('agree'))
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ agree: true }),
    )
  })

  it('should display hint text when provided', () => {
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ name: '' }}>
          <FormField component={TextField} name='name' hint='Enter your name' />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByText('Enter your name')).toBeInTheDocument()
  })

  it('should disable field when FormField disabled prop is set', () => {
    render(
      <Form onSubmit={() => {}}>
        <FormContainer value={{ foo: '' }}>
          <FormField component={TextField} name='foo' disabled />
        </FormContainer>
      </Form>,
    )
    expect(screen.getByTestId('foo')).toBeDisabled()
  })

  it('should suppress error display when noError is true', () => {
    const onSubmit = jest.fn((e) => e.preventDefault())
    const { container } = render(
      <Form onSubmit={onSubmit}>
        <FormContainer value={{ foo: '' }}>
          <FormField component={TextField} name='foo' required noError />
        </FormContainer>
      </Form>,
    )
    submitForm(container)
    expect(screen.queryByText('Required field.')).not.toBeInTheDocument()
  })
})
