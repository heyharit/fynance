export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 125" fill="none" className={className}>
      {/* Spine (Extended at the bottom) */}
      <path d="M 10 35 h 25 v 85 h -25 z" fill="currentColor" />
      {/* Middle Bar */}
      <path d="M 40 75 h 25 v 20 h -25 z" fill="currentColor" />
      {/* Elite Top Arrow (Blue) */}
      <path d="M 40 35 h 25 l 30 -30 v 35 l -30 30 h -25 z" fill="#0ea5e9" />
    </svg>
  )
}
