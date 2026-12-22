import '@testing-library/jest-dom/vitest'

// jsdom has no layout, so it leaves this out.
if (typeof Element !== 'undefined') Element.prototype.scrollIntoView ??= () => {}
