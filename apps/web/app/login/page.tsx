import { AuthPanel } from "./auth-panel";

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="bg-dots flex min-h-[32rem] items-center justify-center rounded-3xl bg-forest-deep px-4 py-10 sm:py-16">
        <AuthPanel />
      </div>
    </div>
  );
}
