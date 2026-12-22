import { z } from 'zod'

/** Our security header forbids code made at runtime, which Zod uses for speed. */
z.config({ jitless: true })
