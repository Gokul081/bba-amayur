import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => cleanup())

if (!URL.createObjectURL) URL.createObjectURL = vi.fn(() => 'blob:test-image')
if (!URL.revokeObjectURL) URL.revokeObjectURL = vi.fn()
