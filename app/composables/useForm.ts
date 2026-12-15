import type { ApiError, ApiValidationErrors } from '~/types/api'

/**
 * Small helper for submit buttons, field errors and a form-level error banner.
 */
export function useFormState() {
  const busy = ref(false)
  const errors = ref<ApiValidationErrors>({})
  const message = ref<string | null>(null)
  /** Full error body of the last failure (e.g. the 409 duplicate pointer). */
  const payload = ref<unknown>(null)

  async function submit<T>(action: () => Promise<T>): Promise<T | undefined> {
    busy.value = true
    errors.value = {}
    message.value = null
    payload.value = null
    try {
      return await action()
    }
    catch (e) {
      const err = e as ApiError
      errors.value = err.errors ?? {}
      payload.value = err.payload
      // Field errors are shown next to the fields; show the banner only when there are none.
      message.value = Object.keys(errors.value).length ? null : err.message
      return undefined
    }
    finally {
      busy.value = false
    }
  }

  function reset() {
    errors.value = {}
    message.value = null
    payload.value = null
  }

  return { busy, errors, message, payload, submit, reset }
}
