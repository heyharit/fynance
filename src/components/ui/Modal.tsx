import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { Button } from './Button'

// ─── Generic Modal ────────────────────────────────────────────────────────────
type ModalProps = {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg'
}

export function Modal({ open, onClose, title, children, size = 'md' }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' }

  return createPortal(
    <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      {/* Panel */}
      <div ref={ref} className={`relative z-10 w-full ${widths[size]} bg-background border-2 border-border shadow-2xl animate-in zoom-in-95 fade-in duration-200`}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
          <h2 className="font-black uppercase tracking-widest text-sm">{title}</h2>
          <button onClick={onClose} className="p-1 hover:text-primary transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>
        {/* Body */}
        <div className="p-6">{children}</div>
      </div>
    </div>,
    document.body
  )
}

// ─── Confirm Dialog ───────────────────────────────────────────────────────────
type ConfirmProps = {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false, onConfirm, onCancel }: ConfirmProps) {
  if (!open) return null
  return (
    <Modal open={open} onClose={onCancel} title={title} size="sm">
      <p className="text-sm text-muted-foreground leading-relaxed mb-6">{message}</p>
      <div className="flex gap-3 justify-end">
        <Button variant="outline" onClick={onCancel} className="rounded-none font-bold uppercase tracking-widest px-5">
          {cancelLabel}
        </Button>
        <Button onClick={onConfirm} className={`rounded-none font-bold uppercase tracking-widest px-5 ${danger ? 'bg-destructive text-white hover:bg-destructive/90' : 'bg-primary text-white'}`}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}
