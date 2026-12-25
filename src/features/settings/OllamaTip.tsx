/** Ollama only answers websites it was told about. */
export function OllamaTip() {
  const site = window.location.origin
  return (
    <details className="settings-tip">
      <summary>Allow this site in Ollama or LM Studio</summary>
      <p>
        <strong>Ollama</strong> refuses websites until you name them. Run this once, then quit Ollama fully and open it again. It replaces
        any sites you allowed before.
      </p>
      <p>Windows:</p>
      <pre tabIndex={0}>
        <code>setx OLLAMA_ORIGINS "{site}"</code>
      </pre>
      <p>Mac:</p>
      <pre tabIndex={0}>
        <code>launchctl setenv OLLAMA_ORIGINS "{site}"</code>
      </pre>
      <p>
        <strong>LM Studio:</strong> turn on CORS in its server settings, and use the address <code>http://localhost:1234/v1</code>.
      </p>
      <p>
        <strong>Slow or out of memory?</strong> In Ollama's settings, lower the context length to about 16k. For Taglish and Bisaya, use
        the biggest model your computer can run. In our test a 3B model answered in English.
      </p>
      <p>Your browser may also ask if this site can connect to apps on this device. Choose Allow.</p>
    </details>
  )
}
