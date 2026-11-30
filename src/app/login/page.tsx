import type { Metadata } from "next";
import LoginForm from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="w-full max-w-sm">
        <p className="text-sm text-neutral-500">Vodor Admin</p>
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">Log in</h1>
        <LoginForm />
      </div>
    </main>
  );
}
