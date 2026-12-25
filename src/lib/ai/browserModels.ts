/** The models that can run inside the browser. Measured on a Ryzen 7 4800H with
    8 threads: see docs/decisions.md. Each address names one exact version, so
    the file can't change under us. */

export const BROWSER_MODELS = [
  {
    id: 'qwen-2b',
    name: 'Qwen3.5 2B',
    size: '1.28 GB',
    bytes: 1_280_835_840,
    hint: 'Better answers. Best on a laptop with 8 GB of memory or more.',
    url: 'https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/f6d5376be1edb4d416d56da11e5397a961aca8ae/Qwen3.5-2B-Q4_K_M.gguf',
  },
  {
    id: 'qwen-0.8b',
    name: 'Qwen3.5 0.8B',
    size: '0.53 GB',
    bytes: 532_517_120,
    hint: 'Lighter and faster, but it makes more mistakes and can say the opposite of your note.',
    url: 'https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/6ab461498e2023f6e3c1baea90a8f0fe38ab64d0/Qwen3.5-0.8B-Q4_K_M.gguf',
  },
] as const

export type BrowserModel = (typeof BROWSER_MODELS)[number]
export type BrowserModelId = BrowserModel['id']

export const modelOf = (id: BrowserModelId): BrowserModel => BROWSER_MODELS.find((model) => model.id === id)!
