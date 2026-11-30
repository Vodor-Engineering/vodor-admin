import type { Metadata } from "next";
import LoginForm from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <main className="grid flex-1 lg:grid-cols-2">
      {/* The shop's policy-page photo. Decorative, so not announced. */}
      <div
        aria-hidden
        className="relative hidden bg-[#33445a] bg-[url(/img/login.webp)] bg-cover bg-center lg:block"
      >
        <div className="absolute inset-0 bg-linear-to-b from-navy/30 via-transparent to-navy/50" />
        <p className="absolute top-8 left-10 font-italiana text-[42px] leading-none text-wordmark [text-shadow:0_1px_3px_rgba(0,0,0,.18)]">
          Vodor
        </p>
        <p className="absolute bottom-10 left-10 font-dosis text-lg font-light tracking-[0.2em] text-light uppercase">
          Premium Linen Menswear
        </p>
      </div>

      <div className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm">
          <p className="mb-10 font-italiana text-5xl leading-none text-ink lg:hidden">Vodor</p>
          <p className="text-[11px] font-medium tracking-[0.2em] text-sand-ink uppercase">Admin</p>
          <h1 className="mt-2 font-dosis text-4xl font-light tracking-wide text-ink">Log in</h1>
          <p className="mt-3 mb-10 text-sm leading-relaxed">
            For Vodor staff. Use the email and password the owner set up for you.
          </p>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
