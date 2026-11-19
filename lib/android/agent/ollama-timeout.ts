export function ollamaTimeoutMs(value = process.env.OLLAMA_TIMEOUT_MS): number {
  const configured = Number(value ?? 180000);
  return Number.isFinite(configured)
    ? Math.min(600000, Math.max(1000, configured))
    : 180000;
}
