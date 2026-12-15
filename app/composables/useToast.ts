export interface Toast {
  id: number
  tone: 'success' | 'danger' | 'info'
  message: string
}

let nextId = 1

export function useToast() {
  const toasts = useState<Toast[]>('toasts', () => [])

  function dismiss(id: number) {
    toasts.value = toasts.value.filter(t => t.id !== id)
  }

  function show(message: string, tone: Toast['tone'] = 'success', timeout = 4000) {
    const id = nextId++
    toasts.value = [...toasts.value, { id, tone, message }]
    if (import.meta.client && timeout > 0) setTimeout(() => dismiss(id), timeout)
  }

  return {
    toasts,
    dismiss,
    success: (m: string) => show(m, 'success'),
    error: (m: string) => show(m, 'danger', 6000),
    info: (m: string) => show(m, 'info'),
  }
}
