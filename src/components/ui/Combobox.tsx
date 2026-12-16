import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Search } from 'lucide-react'

type ComboboxProps = {
  options: { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  'data-field'?: string
  onKeyDown?: (e: React.KeyboardEvent) => void
}

export function Combobox({ options, value, onChange, placeholder = "Select...", className = "", 'data-field': dataField, onKeyDown }: ComboboxProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLDivElement>(null)
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 })

  const selectedLabel = options.find(o => o.value === value)?.label || ''

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        // Also check if they clicked inside the portal
        const portal = document.getElementById('combobox-portal')
        if (portal && portal.contains(event.target as Node)) return
        setOpen(false)
      }
    }
    
    function handleScroll(e: Event) {
      if (open && e.target !== document.getElementById('combobox-portal')) {
        setOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    window.addEventListener("scroll", handleScroll, true)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      window.removeEventListener("scroll", handleScroll, true)
    }
  }, [open])

  useEffect(() => {
    if (open && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect()
      setCoords({
        top: rect.bottom + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width
      })
    }
  }, [open])

  const filteredOptions = options.filter(o => 
    o.label.toLowerCase().includes(search.toLowerCase())
  )

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !open) {
      e.preventDefault()
      if (onKeyDown) onKeyDown(e)
    } else if (e.key === 'ArrowDown' || e.key === 'Enter') {
      if (!open) {
        setOpen(true)
        e.preventDefault()
      }
    }
  }

  return (
    <div className={`relative w-full ${className} ${open ? 'z-50' : ''}`} ref={containerRef}>
      <div 
        ref={triggerRef}
        tabIndex={0}
        data-field={dataField}
        className="flex items-center justify-between w-full h-12 px-3 bg-transparent border border-transparent hover:border-border focus:border-primary focus:ring-1 focus:ring-primary cursor-pointer transition-all outline-none"
        onClick={() => setOpen(!open)}
        onKeyDown={handleKeyDown}
      >
        <span className={`truncate ${!selectedLabel ? 'text-muted-foreground' : 'text-foreground'}`}>
          {selectedLabel || placeholder}
        </span>
        <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 ml-2 opacity-50" />
      </div>

      {open && createPortal(
        <div 
          id="combobox-portal"
          style={{ position: 'absolute', top: coords.top + 4, left: coords.left, width: coords.width }} 
          className="z-[9999] bg-background border border-border shadow-2xl animate-in fade-in zoom-in-95 duration-100"
        >
          <div className="flex items-center px-3 border-b border-border">
            <Search className="h-4 w-4 text-muted-foreground mr-2 shrink-0" />
            <input 
              autoFocus
              className="w-full h-10 bg-transparent border-none outline-none text-sm placeholder:text-muted-foreground"
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filteredOptions.length > 0) {
                  onChange(filteredOptions[0].value)
                  setSearch('')
                  setOpen(false)
                  setTimeout(() => triggerRef.current?.focus(), 10)
                } else if (e.key === 'Escape') {
                  setOpen(false)
                  setTimeout(() => triggerRef.current?.focus(), 10)
                }
              }}
            />
          </div>
          <ul className="max-h-60 overflow-y-auto">
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-4 text-sm text-center text-muted-foreground">No results found.</li>
            ) : (
              filteredOptions.map((option, index) => (
                <li 
                  key={option.value}
                  className={`px-3 py-2 text-sm cursor-pointer hover:bg-muted/30 transition-colors ${option.value === value || index === 0 && search ? 'bg-primary/10 text-primary font-bold' : 'text-foreground'}`}
                  onClick={() => {
                    onChange(option.value)
                    setSearch('')
                    setOpen(false)
                    setTimeout(() => triggerRef.current?.focus(), 10)
                  }}
                >
                  {option.label}
                </li>
              ))
            )}
          </ul>
        </div>, document.body
      )}
    </div>
  )
}
