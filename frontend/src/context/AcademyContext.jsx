import { createContext, useContext } from 'react'

export const AcademyContext = createContext({ loading: true, data: null, error: null })

export function useAcademy() {
  return useContext(AcademyContext)
}
