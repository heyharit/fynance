import { useState, useCallback, useEffect } from 'react'
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react'

type ToastType = 'success' | 'error' | 'warning' | 'info'
type Toast = { id: string; message: string; type: ToastType }

let toastListener: ((toast: Toast) => void) | null = null

export function toast(message: string, type: ToastType = 'success') {
  const id = Math.random().toString(36).slice(2)
  if (toastListener) toastListener({ id, message, type })
}

const ICONS = {
  success: CheckCircle,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
}

const STYLES: Record<ToastType, string> = {
  success: 'border-l-4 border-green-500 bg-background',
  error: 'border-l-4 border-red-500 bg-background',
  warning: 'border-l-4 border-yellow-500 bg-background',
  info: 'border-l-4 border-primary bg-background',
}

const ICON_STYLES: Record<ToastType, string> = {
  success: 'text-green-500',
  error: 'text-red-500',
  warning: 'text-yellow-500',
  info: 'text-primary',
}

export function ToastContainer() {
  const [toasts, setToasts] = useState<Toast[]>([])

  const remove = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  useEffect(() => {
    toastListener = (t: Toast) => {
      setToasts(prev => [...prev.slice(-4), t])
      setTimeout(() => remove(t.id), 4000)
    }
    return () => { toastListener = null }
  }, [remove])

  if (toasts.length === 0) return null

  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => {
        const Icon = ICONS[t.type]
        return (
          <div key={t.id}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 shadow-xl border border-border rounded-none max-w-xs w-72 animate-in slide-in-from-right-4 fade-in duration-300 ${STYLES[t.type]}`}>
            <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${ICON_STYLES[t.type]}`} />
            <p className="text-sm font-bold flex-1 leading-snug">{t.message}</p>
            <button onClick={() => remove(t.id)} className="text-muted-foreground hover:text-foreground transition-colors shrink-0">
              <X className="h-3 w-3" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
