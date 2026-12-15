/* Puts an avatar's HTML in its shadow root in a way that a strict Content-Security-Policy accepts: the styles go as
   constructed sheets and through the DOM, not inline, and the HTML through a Trusted Types policy called pet-engine. The
   HTML is the avatar's own, written by whoever made it: nothing that comes from outside goes through here. */

interface TrustedTypes {
  createPolicy(name: string, rules: { createHTML: (html: string) => string }): { createHTML: (html: string) => string };
}

let policy: { createHTML: (html: string) => string } | undefined;
function trusted(html: string): string {
  const { trustedTypes } = globalThis as { trustedTypes?: TrustedTypes };
  policy ??= trustedTypes?.createPolicy('pet-engine', { createHTML: (text) => text }) ?? { createHTML: (text) => text };
  return policy.createHTML(html);
}

/** Reads the HTML once, the first time, and gives what puts it in each shadow root. */
export function shadowContent(html: string): (root: ShadowRoot) => void {
  let content: DocumentFragment | undefined;
  let sheets: CSSStyleSheet[] = [];
  return (root) => {
    if (!content) {
      const holder = document.createElement('template');
      holder.innerHTML = trusted(html.replace(/\sstyle=(?=["'])/g, ' data-style='));
      ({ content } = holder);
      sheets = [...content.querySelectorAll('style')].map((style) => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(style.textContent);
        style.remove();
        return sheet;
      });
    }
    root.adoptedStyleSheets = sheets;
    root.replaceChildren(document.importNode(content, true));
    for (const element of root.querySelectorAll<SVGElement>('[data-style]')) {
      element.style.cssText = element.dataset.style ?? '';
      element.removeAttribute('data-style');
    }
  };
}
