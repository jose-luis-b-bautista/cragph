import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from './ui'

/**
 * Two-tap destructive action. The first tap only arms the button; the second
 * (within three seconds) runs the handler. A stray thumb cannot delete a
 * sector, and no modal library is needed (SPEC §6.6).
 */
export function ConfirmButton({
  onConfirm,
  children,
  confirmLabel = 'Tap again to confirm',
  disabled,
  title,
  variant = 'danger',
  className,
}: {
  onConfirm: () => void | Promise<unknown>
  children: ReactNode
  confirmLabel?: string
  disabled?: boolean
  title?: string
  variant?: 'danger' | 'secondary' | 'primary' | 'ghost'
  className?: string
}) {
  const [armed, setArmed] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  const handleClick = () => {
    if (!armed) {
      setArmed(true)
      timer.current = setTimeout(() => setArmed(false), 3000)
      return
    }
    if (timer.current) clearTimeout(timer.current)
    setArmed(false)
    void onConfirm()
  }

  return (
    <Button
      type="button"
      variant={armed ? 'danger' : variant}
      disabled={disabled}
      title={title}
      aria-pressed={armed}
      onClick={handleClick}
      className={className}
    >
      {armed ? confirmLabel : children}
    </Button>
  )
}
