/** Every API route answers with one of these.
    `starting` means the AI server is waking up: wait a little and ask again.
    `unusable` means the AI answered, but its answers failed our checks. */
export type ApiErrorCode = 'starting' | 'unusable'

export type ApiResult<T> = { success: true; data: T } | { success: false; error: string; code?: ApiErrorCode }
