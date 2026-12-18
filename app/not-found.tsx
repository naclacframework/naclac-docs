import { getPatternRedirects } from "@/content/nav";
import { NotFoundRedirect } from "./not-found-redirect";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2">
        <a href="/" className="underline">
          Back to the documentation
        </a>
      </p>
      <NotFoundRedirect patterns={getPatternRedirects()} />
    </main>
  );
}
