import * as React from "react"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

export interface CheckboxProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  checked?: boolean | "indeterminate"
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
}

const Checkbox = React.forwardRef<HTMLButtonElement, CheckboxProps>(
  ({ className, checked: controlledChecked, defaultChecked = false, onCheckedChange, disabled, id, ...props }, ref) => {
    const [uncontrolledChecked, setUncontrolledChecked] = React.useState<boolean>(defaultChecked)
    const isControlled = controlledChecked !== undefined
    const isChecked = isControlled ? !!controlledChecked : uncontrolledChecked

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (disabled) return
      props.onClick?.(e)
      if (e.defaultPrevented) return

      const newChecked = !isChecked
      if (!isControlled) {
        setUncontrolledChecked(newChecked)
      }
      onCheckedChange?.(newChecked)
    }

    const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
      props.onKeyDown?.(e)
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault()
        if (disabled) return
        const newChecked = !isChecked
        if (!isControlled) {
          setUncontrolledChecked(newChecked)
        }
        onCheckedChange?.(newChecked)
      }
    }

    return (
      <button
        type="button"
        role="checkbox"
        id={id}
        aria-checked={isChecked}
        data-state={isChecked ? "checked" : "unchecked"}
        disabled={disabled}
        ref={ref}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={cn(
          "peer h-4 w-4 shrink-0 rounded-sm border border-primary shadow focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 inline-flex items-center justify-center transition-colors",
          isChecked ? "bg-primary text-primary-foreground" : "bg-transparent text-transparent",
          className
        )}
        {...props}
      >
        <Check className={cn("h-3.5 w-3.5 transition-opacity", isChecked ? "opacity-100" : "opacity-0")} />
      </button>
    )
  }
)
Checkbox.displayName = "Checkbox"

export { Checkbox }
