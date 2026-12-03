import type * as React from "react"

export type ToastType = "default" | "success" | "error" | "warning" | "info" | "loading"

export interface ToastAction {
  label: string
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void
}

export interface ToastOptions {
  id?: string | number
  description?: React.ReactNode
  duration?: number
  action?: ToastAction
  cancel?: ToastAction
  dismissible?: boolean
  icon?: React.ReactNode
  type?: ToastType
  className?: string
  style?: React.CSSProperties
  [key: string]: any
}

export interface ToastItem extends ToastOptions {
  id: string | number
  title: React.ReactNode
  type: ToastType
  createdAt: number
}

export type ToastSubscriber = (toast: ToastItem | { id: string | number; dismiss: true }) => void

export class ToastObserver {
  private subscribers: ToastSubscriber[] = []
  private activeToasts: ToastItem[] = []
  private counter = 0

  subscribe = (subscriber: ToastSubscriber) => {
    this.subscribers.push(subscriber)
    // Replay currently active toasts
    this.activeToasts.forEach((t) => subscriber(t))
    return () => {
      const idx = this.subscribers.indexOf(subscriber)
      if (idx !== -1) {
        this.subscribers.splice(idx, 1)
      }
    }
  }

  private publish = (data: ToastItem | { id: string | number; dismiss: true }) => {
    this.subscribers.forEach((sub) => sub(data))
  }

  create = (title: React.ReactNode, options?: ToastOptions): string | number => {
    const id = options?.id ?? ++this.counter
    const type: ToastType = options?.type ?? "default"
    const newToast: ToastItem = {
      ...options,
      id,
      title,
      type,
      dismissible: options?.dismissible ?? true,
      duration: options?.duration ?? (type === "loading" ? Infinity : 4000),
      createdAt: Date.now(),
    }

    const existingIdx = this.activeToasts.findIndex((t) => t.id === id)
    if (existingIdx !== -1) {
      this.activeToasts[existingIdx] = newToast
    } else {
      this.activeToasts.push(newToast)
    }

    this.publish(newToast)
    return id
  }

  dismiss = (id?: string | number) => {
    if (id === undefined) {
      const allIds = this.activeToasts.map((t) => t.id)
      this.activeToasts = []
      allIds.forEach((itemId) => this.publish({ id: itemId, dismiss: true }))
      return
    }

    this.activeToasts = this.activeToasts.filter((t) => t.id !== id)
    this.publish({ id, dismiss: true })
    return id
  }

  getActiveToasts = () => {
    return this.activeToasts
  }
}

export const toastObserver = new ToastObserver()

export interface ToastPromiseOptions<T> {
  loading: React.ReactNode
  success: React.ReactNode | ((data: T) => React.ReactNode)
  error: React.ReactNode | ((err: any) => React.ReactNode)
  description?: React.ReactNode
}

export interface ToastFunction {
  (message: React.ReactNode, options?: ToastOptions): string | number
  success: (message: React.ReactNode, options?: ToastOptions) => string | number
  error: (message: React.ReactNode, options?: ToastOptions) => string | number
  warning: (message: React.ReactNode, options?: ToastOptions) => string | number
  info: (message: React.ReactNode, options?: ToastOptions) => string | number
  message: (message: React.ReactNode, options?: ToastOptions) => string | number
  loading: (message: React.ReactNode, options?: ToastOptions) => string | number
  promise: <T>(
    promise: Promise<T> | (() => Promise<T>),
    options: ToastPromiseOptions<T>
  ) => Promise<T>
  dismiss: (id?: string | number) => string | number | undefined
  custom: (
    jsx: (id: string | number) => React.ReactNode,
    options?: ToastOptions
  ) => string | number
  getToasts: () => ToastItem[]
}

const basicToast = ((message: React.ReactNode, options?: ToastOptions) => {
  return toastObserver.create(message, { ...options, type: options?.type ?? "default" })
}) as ToastFunction

basicToast.success = (message: React.ReactNode, options?: ToastOptions) => {
  return toastObserver.create(message, { ...options, type: "success" })
}

basicToast.error = (message: React.ReactNode, options?: ToastOptions) => {
  return toastObserver.create(message, { ...options, type: "error" })
}

basicToast.warning = (message: React.ReactNode, options?: ToastOptions) => {
  return toastObserver.create(message, { ...options, type: "warning" })
}

basicToast.info = (message: React.ReactNode, options?: ToastOptions) => {
  return toastObserver.create(message, { ...options, type: "info" })
}

basicToast.message = (message: React.ReactNode, options?: ToastOptions) => {
  return toastObserver.create(message, options)
}

basicToast.loading = (message: React.ReactNode, options?: ToastOptions) => {
  return toastObserver.create(message, { ...options, type: "loading" })
}

basicToast.dismiss = (id?: string | number) => {
  return toastObserver.dismiss(id)
}

basicToast.custom = (
  jsx: (id: string | number) => React.ReactNode,
  options?: ToastOptions
) => {
  const id = options?.id ?? Date.now()
  return toastObserver.create(jsx(id), { ...options, id })
}

basicToast.promise = <T,>(
  promise: Promise<T> | (() => Promise<T>),
  options: ToastPromiseOptions<T>
): Promise<T> => {
  const id = basicToast.loading(options.loading, { description: options.description })
  const p = typeof promise === "function" ? promise() : promise

  p.then((res) => {
    const successMsg =
      typeof options.success === "function" ? options.success(res) : options.success
    basicToast.success(successMsg, { id })
  }).catch((err) => {
    const errorMsg =
      typeof options.error === "function" ? options.error(err) : options.error
    basicToast.error(errorMsg, { id })
  })

  return p
}

basicToast.getToasts = () => toastObserver.getActiveToasts()

export const toast = basicToast
