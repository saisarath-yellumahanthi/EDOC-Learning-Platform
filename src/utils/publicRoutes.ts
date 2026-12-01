export type PublicLegalPath =
  | '/privacy-policy'
  | '/terms'
  | '/refund-policy'
  | '/contact';

export interface PublicLegalRouteItem {
  path: PublicLegalPath;
  label: string;
  shortLabel: string;
}

export const PUBLIC_LEGAL_ROUTES: readonly PublicLegalRouteItem[] = [
  {
    path: '/privacy-policy',
    label: 'Privacy Policy',
    shortLabel: 'Privacy Policy',
  },
  {
    path: '/terms',
    label: 'Terms & Conditions',
    shortLabel: 'Terms',
  },
  {
    path: '/refund-policy',
    label: 'Cancellation & Refund Policy',
    shortLabel: 'Refund Policy',
  },
  {
    path: '/contact',
    label: 'Contact Us',
    shortLabel: 'Contact',
  },
] as const;

export const ROUTE_CHANGE_EVENT = 'edoc:route-change';

const PUBLIC_PATH_SET = new Set<string>(
  PUBLIC_LEGAL_ROUTES.map((route) => route.path)
);

export function normalizePathname(pathname: string): string {
  const trimmed = (pathname || '/').trim().toLowerCase();
  if (trimmed === '/' || trimmed === '') return '/';
  return trimmed.replace(/\/+$/, '');
}

export function matchPublicLegalRoute(
  pathname: string
): PublicLegalPath | null {
  const normalized = normalizePathname(pathname);
  if (PUBLIC_PATH_SET.has(normalized)) {
    return normalized as PublicLegalPath;
  }
  return null;
}

export function navigateToPath(targetPath: string): void {
  if (typeof window === 'undefined') return;
  const current = window.location.pathname;
  if (current !== targetPath) {
    window.history.pushState({}, '', targetPath);
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
  window.dispatchEvent(new Event(ROUTE_CHANGE_EVENT));
}
