/**
 * Copyright since 2025 Mifos Initiative
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { createAdHocQueryMock } = vi.hoisted(() => ({
  createAdHocQueryMock: vi.fn(),
}))

vi.mock('@/fineract-api', () => ({
  Configuration: class {},
  AdhocQueryApiApi: class {
    createAdHocQuery = createAdHocQueryMock
  },
}))

// Use the application's option IDs and labels with a native select in jsdom.
vi.mock('@/components/custom/select/AppSelect', () => ({
  default: ({
    selectLabel,
    selectValue,
    selectOnChange,
    selectOptions,
  }: {
    selectLabel: string
    selectValue: string
    selectOnChange: (value: string) => void
    selectOptions: { id: number | string; name: string }[]
  }) => (
    <select
      aria-label={selectLabel}
      value={selectValue}
      onChange={e => selectOnChange(e.target.value)}
    >
      <option value="">Select frequency</option>
      {selectOptions.map(option => (
        <option key={option.id} value={String(option.id)}>
          {option.name}
        </option>
      ))}
    </select>
  ),
}))

import CreateAdhocQuery from '../CreateAdhocQuery'

const renderForm = () => {
  render(
    <MemoryRouter initialEntries={['/organization/adhoc-query/create']}>
      <Routes>
        <Route
          path="/organization/adhoc-query/create"
          element={<CreateAdhocQuery />}
        />
        <Route
          path="/organization/adhoc-query"
          element={<div>Adhoc Query list</div>}
        />
      </Routes>
    </MemoryRouter>
  )

  const fields = screen.getAllByRole('textbox')
  const values = ['Report', 'select 1', 'report_table', 'total']
  values.forEach((value, index) =>
    fireEvent.change(fields[index], { target: { value } })
  )
}

const selectFrequency = (name: string) => {
  const option = screen.getByRole<HTMLOptionElement>('option', { name })
  fireEvent.change(
    screen.getByRole('combobox', { name: 'Report Run Frequency' }),
    {
      target: { value: option.value },
    }
  )
}

describe('CreateAdhocQuery', () => {
  beforeEach(() => {
    createAdHocQueryMock.mockResolvedValue({ data: { resourceId: 1 } })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.restoreAllMocks()
  })

  it.each<[string, number]>([
    ['Daily', 1],
    ['Weekly', 2],
    ['Monthly', 3],
  ])('submits %s as the Fineract frequency ID %s', async (name, id) => {
    renderForm()
    selectFrequency(name)
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByText('Adhoc Query list')).toBeTruthy()
    expect(createAdHocQueryMock).toHaveBeenCalledWith(
      expect.objectContaining({ reportRunFrequency: id })
    )
  })

  it('does not send a frequency when none is selected', async () => {
    renderForm()
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByText('Adhoc Query list')).toBeTruthy()
    expect(createAdHocQueryMock).toHaveBeenCalledWith(
      expect.objectContaining({ reportRunFrequency: undefined })
    )
  })

  it('stays on the create form when the request fails', async () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
    createAdHocQueryMock.mockRejectedValueOnce(new Error('Request failed'))
    renderForm()
    selectFrequency('Weekly')
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))

    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith('Failed to create Adhoc Query')
    )
    expect(screen.queryByText('Adhoc Query list')).toBeNull()
    expect(screen.getByRole('button', { name: 'Submit' })).toBeTruthy()
  })
})
