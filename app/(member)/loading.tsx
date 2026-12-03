/** Shown instantly while a member page loads: the shape of the page, no spinner. */
export default function MemberLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl animate-pulse px-4 py-8 md:px-8 md:py-10" aria-busy="true" aria-label="Loading">
      <div className="h-4 w-20 rounded bg-cream-200" />
      <div className="mt-4 flex items-center gap-4">
        <div className="h-12 w-12 rounded-xl bg-cream-200" />
        <div className="h-9 w-64 rounded bg-cream-200" />
      </div>
      <div className="mt-4 h-4 w-full max-w-xl rounded bg-cream-200" />
      <div className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-48 rounded-xl border border-cream-300 bg-paper" />
        ))}
      </div>
    </div>
  );
}
