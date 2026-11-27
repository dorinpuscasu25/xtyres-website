import { ReactNode } from 'react';

export function LegalLink({ href, children, className = 'underline' }: { href: string; children: ReactNode; className?: string }) {
  return <a href={href} className={className} onClick={(event) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.history.pushState({}, '', href);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }}>{children}</a>;
}
