import { setSafeHtml } from './domSafe';

/** Druckt ein einzelnes HTML-Blatt über den versteckten Druckbereich (siehe styles/print.css). */
export function printSheet(html: string): void {
  const root = document.getElementById('print-protocol-root');
  if (!root) return;
  setSafeHtml(root, html);
  window.addEventListener('afterprint', () => setSafeHtml(root, ''), { once: true });
  window.setTimeout(() => window.print(), 120);
}
