import { Link } from 'react-router'

export default function NotFoundPage() {
  return (
    <div className="py-16 text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-zinc-500">
        404
      </p>
      <h1 className="mt-2 text-3xl font-black">This page is off-route</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600">
        The crag, sector or page you followed does not exist — or it was
        archived and its link changed.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-zinc-50 hover:bg-emerald-800"
      >
        Browse all crags
      </Link>
    </div>
  )
}
