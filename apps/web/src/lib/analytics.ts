declare global {
  interface Window {
    stonks?: { event: (name: string, props?: Record<string, string>) => void };
  }
}

export function trackEvent(name: string, props?: Record<string, string>) {
  window.stonks?.event(name, props);
}
