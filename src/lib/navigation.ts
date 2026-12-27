export function isNavigationActive(pathname: string, href: string): boolean {
  if (href === "/analysis-jobs" && pathname === "/quick-test") return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}
