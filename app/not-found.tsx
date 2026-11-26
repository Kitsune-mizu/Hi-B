import { HibiErrorView } from "@/components/errors/hibi-error-view";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-white text-slate-950">
      <HibiErrorView
        category="APPLICATION_ERROR"
        code="NOT_FOUND"
        httpStatus={404}
        title="Page Not Found"
        message="The page or sector you are looking for does not exist or has been moved."
        showRetry={false}
        showLogin={false}
      />
    </main>
  );
}