"use client"

import React, {
  useState,
  useEffect,
  useContext,
  createContext,
  forwardRef,
} from "react"
import { cn } from "@/lib/utils"

interface AvatarContextType {
  imageLoaded: boolean
  setImageLoaded: React.Dispatch<React.SetStateAction<boolean>>
  hasImage: boolean
  setHasImage: React.Dispatch<React.SetStateAction<boolean>>
}

const AvatarContext = createContext<AvatarContextType | null>(null)

const Avatar = forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, children, ...props }, ref) => {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [hasImage, setHasImage] = useState(false)

  return (
    <AvatarContext.Provider value={{ imageLoaded, setImageLoaded, hasImage, setHasImage }}>
      <div
        ref={ref}
        className={cn(
          "relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full",
          className
        )}
        {...props}
      >
        {children}
      </div>
    </AvatarContext.Provider>
  )
})
Avatar.displayName = "Avatar"

export interface AvatarImageProps
  extends React.ImgHTMLAttributes<HTMLImageElement> {
  onLoadingStatusChange?: (status: "idle" | "loading" | "loaded" | "error") => void
}

const AvatarImage = forwardRef<HTMLImageElement, AvatarImageProps>(
  ({ className, src, alt = "", onLoadingStatusChange, ...props }, ref) => {
    const context = useContext(AvatarContext)
    const [status, setStatus] = useState<"idle" | "loading" | "loaded" | "error">(
      src ? "loading" : "idle"
    )

    useEffect(() => {
      if (context) {
        context.setHasImage(!!src)
      }
      if (!src) {
        setStatus("idle")
        onLoadingStatusChange?.("idle")
        return
      }

      setStatus("loading")
      onLoadingStatusChange?.("loading")

      const img = new Image()
      img.src = src
      img.onload = () => {
        setStatus("loaded")
        if (context) context.setImageLoaded(true)
        onLoadingStatusChange?.("loaded")
      }
      img.onerror = () => {
        setStatus("error")
        if (context) context.setImageLoaded(false)
        onLoadingStatusChange?.("error")
      }
    }, [src, context, onLoadingStatusChange])

    if (status !== "loaded" || !src) {
      return null
    }

    return (
      <img
        ref={ref}
        src={src}
        alt={alt}
        className={cn("aspect-square h-full w-full object-cover", className)}
        {...props}
      />
    )
  }
)
AvatarImage.displayName = "AvatarImage"

const AvatarFallback = forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, children, ...props }, ref) => {
  const context = useContext(AvatarContext)

  if (context?.hasImage && context?.imageLoaded) {
    return null
  }

  return (
    <div
      ref={ref}
      className={cn(
        "flex h-full w-full items-center justify-center rounded-full bg-muted select-none",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
})
AvatarFallback.displayName = "AvatarFallback"

export { Avatar, AvatarImage, AvatarFallback }
