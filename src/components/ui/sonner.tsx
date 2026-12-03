import * as React from "react"
import { createPortal } from "react-dom"
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  Loader2,
  X,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  toast,
  toastObserver,
  type ToastType,
  type ToastAction,
  type ToastOptions,
  type ToastItem,
  type ToastSubscriber,
  type ToastPromiseOptions,
  type ToastFunction,
} from "./sonner-toast"

export type {
  ToastType,
  ToastAction,
  ToastOptions,
  ToastItem,
  ToastSubscriber,
  ToastPromiseOptions,
  ToastFunction,
}

export interface ToasterProps {
  position?:
    | "top-left"
    | "top-right"
    | "bottom-left"
    | "bottom-right"
    | "top-center"
    | "bottom-center"
  richColors?: boolean
  expand?: boolean
  duration?: number
  visibleToasts?: number
  closeButton?: boolean
  theme?: "light" | "dark" | "system"
  className?: string
  style?: React.CSSProperties
  toastOptions?: {
    className?: string
    classNames?: {
      toast?: string
      title?: string
      description?: string
      actionButton?: string
      cancelButton?: string
      closeButton?: string
    }
  }
}

const Toaster: React.FC<ToasterProps> = ({
  position = "top-right",
  richColors = true,
  duration = 4000,
  closeButton = true,
  className,
  style,
  toastOptions,
}) => {
  const [toasts, setToasts] = React.useState<ToastItem[]>([])

  React.useEffect(() => {
    const unsubscribe = toastObserver.subscribe((data) => {
      if ("dismiss" in data && data.dismiss) {
        setToasts((prev) => prev.filter((t) => t.id !== data.id))
      } else if (!("dismiss" in data)) {
        setToasts((prev) => {
          const idx = prev.findIndex((t) => t.id === data.id)
          if (idx !== -1) {
            const updated = [...prev]
            updated[idx] = data
            return updated
          }
          return [...prev, data]
        })
      }
    })

    return () => unsubscribe()
  }, [])

  // Auto-dismiss timers
  React.useEffect(() => {
    if (toasts.length === 0) return

    const timers: (ReturnType<typeof setTimeout>)[] = []
    toasts.forEach((t) => {
      const toastDuration = t.duration ?? duration
      if (toastDuration > 0 && toastDuration !== Infinity) {
        const elapsed = Date.now() - t.createdAt
        const remaining = Math.max(0, toastDuration - elapsed)
        const timer = setTimeout(() => {
          toastObserver.dismiss(t.id)
        }, remaining)
        timers.push(timer)
      }
    })

    return () => {
      timers.forEach((timer) => clearTimeout(timer))
    }
  }, [toasts, duration])

  if (typeof document === "undefined" || toasts.length === 0) {
    return null
  }

  const positionClasses = {
    "top-right": "top-4 right-4 items-end",
    "top-left": "top-4 left-4 items-start",
    "bottom-right": "bottom-4 right-4 items-end",
    "bottom-left": "bottom-4 left-4 items-start",
    "top-center": "top-4 left-1/2 -translate-x-1/2 items-center",
    "bottom-center": "bottom-4 left-1/2 -translate-x-1/2 items-center",
  }[position] || "top-4 right-4 items-end"

  return createPortal(
    <div
      aria-live="polite"
      aria-label="Notificações"
      className={cn(
        "fixed z-[999999] flex flex-col gap-2 pointer-events-none max-w-[calc(100vw-2rem)] sm:max-w-md w-full",
        positionClasses,
        className
      )}
      style={style}
    >
      {toasts.map((item) => {
        const isRich = richColors && item.type !== "default"
        const typeStyles = {
          default:
            "bg-card text-card-foreground border-border shadow-lg",
          success: isRich
            ? "bg-emerald-50 text-emerald-950 border-emerald-200 dark:bg-emerald-950/90 dark:text-emerald-100 dark:border-emerald-800 shadow-md shadow-emerald-500/10"
            : "bg-card text-card-foreground border-border shadow-lg",
          error: isRich
            ? "bg-rose-50 text-rose-950 border-rose-200 dark:bg-rose-950/90 dark:text-rose-100 dark:border-rose-800 shadow-md shadow-rose-500/10"
            : "bg-card text-card-foreground border-border shadow-lg",
          warning: isRich
            ? "bg-amber-50 text-amber-950 border-amber-200 dark:bg-amber-950/90 dark:text-amber-100 dark:border-amber-800 shadow-md shadow-amber-500/10"
            : "bg-card text-card-foreground border-border shadow-lg",
          info: isRich
            ? "bg-sky-50 text-sky-950 border-sky-200 dark:bg-sky-950/90 dark:text-sky-100 dark:border-sky-800 shadow-md shadow-sky-500/10"
            : "bg-card text-card-foreground border-border shadow-lg",
          loading: isRich
            ? "bg-slate-50 text-slate-950 border-slate-200 dark:bg-slate-900/90 dark:text-slate-100 dark:border-slate-800 shadow-lg"
            : "bg-card text-card-foreground border-border shadow-lg",
        }[item.type]

        const iconMap = {
          default: null,
          success: (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
          ),
          error: (
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
          ),
          warning: (
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          ),
          info: (
            <Info className="h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400 mt-0.5" />
          ),
          loading: (
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary mt-0.5" />
          ),
        }

        const currentIcon = item.icon ?? iconMap[item.type]

        return (
          <div
            key={item.id}
            role="status"
            className={cn(
              "pointer-events-auto flex items-start w-full gap-3 rounded-lg border p-3.5 transition-all duration-200 animate-in fade-in slide-in-from-top-2",
              typeStyles,
              toastOptions?.className,
              toastOptions?.classNames?.toast,
              item.className
            )}
            style={item.style}
          >
            {currentIcon}

            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <div
                className={cn(
                  "text-sm font-medium leading-snug break-words",
                  toastOptions?.classNames?.title
                )}
              >
                {item.title}
              </div>

              {item.description && (
                <div
                  className={cn(
                    "text-xs leading-relaxed opacity-90 break-words",
                    toastOptions?.classNames?.description
                  )}
                >
                  {item.description}
                </div>
              )}

              {item.action && (
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      item.action?.onClick(e)
                      toastObserver.dismiss(item.id)
                    }}
                    className={cn(
                      "rounded bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors",
                      toastOptions?.classNames?.actionButton
                    )}
                  >
                    {item.action.label}
                  </button>
                  {item.cancel && (
                    <button
                      type="button"
                      onClick={(e) => {
                        item.cancel?.onClick(e)
                        toastObserver.dismiss(item.id)
                      }}
                      className={cn(
                        "rounded bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted/80 transition-colors",
                        toastOptions?.classNames?.cancelButton
                      )}
                    >
                      {item.cancel.label}
                    </button>
                  )}
                </div>
              )}
            </div>

            {(closeButton || item.dismissible) && (
              <button
                type="button"
                onClick={() => toastObserver.dismiss(item.id)}
                aria-label="Fechar notificação"
                className={cn(
                  "shrink-0 rounded p-1 text-muted-foreground/70 hover:text-foreground transition-colors -mr-1 -mt-1",
                  toastOptions?.classNames?.closeButton
                )}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )
      })}
    </div>,
    document.body
  )
}

export { Toaster, toast, toastObserver }
export default Toaster
