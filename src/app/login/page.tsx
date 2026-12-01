import type { Metadata } from "next";
import Logo from "@/components/logo";
import { card } from "@/lib/styles";
import LoginForm from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className={`${card} flex w-full max-w-md flex-col gap-6 py-6`}>
        <header className="flex flex-col items-center gap-2 px-6 text-center">
          <Logo className="mb-4 h-14 text-foreground" />
          <h1 className="leading-none font-semibold">Log in</h1>
          <p className="text-sm text-muted-foreground">
            For Vodor staff. Use the email and password the owner set up for you.
          </p>
        </header>
        <div className="px-6">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
