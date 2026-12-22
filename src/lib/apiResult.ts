/** Every API route answers with one of these.
    `starting` means the AI server is waking up: wait a little and ask again. */
export type ApiErrorCode = 'starting'

export type ApiResult<T> = { success: true; data: T } | { success: false; error: string; code?: ApiErrorCode }
