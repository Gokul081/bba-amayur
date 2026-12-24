import { createContext, useCallback, useContext, useState } from 'react'
import { CheckCircle2, CircleAlert, X } from 'lucide-react'

const ToastContext = createContext(() => {})

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() })
    window.setTimeout(() => setToast(null), 4200)
  }, [])
  return <ToastContext.Provider value={notify}>{children}{toast && <div className={`admin-toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}><span>{toast.type === 'error' ? <CircleAlert size={19} /> : <CheckCircle2 size={19} />}</span>{toast.message}<button aria-label="Dismiss notification" onClick={() => setToast(null)}><X size={16} /></button></div>}</ToastContext.Provider>
}

export function useToast() { return useContext(ToastContext) }
