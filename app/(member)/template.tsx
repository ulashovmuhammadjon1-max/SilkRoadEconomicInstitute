/** Re-mounts on every member-area navigation, so each page eases in instead of jumping. */
export default function MemberTemplate({ children }: { children: React.ReactNode }) {
  return <div className="app-in">{children}</div>;
}
