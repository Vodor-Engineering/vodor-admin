"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ApiError, login, meQuery } from "@/lib/api";
import { input, primaryButton } from "@/lib/styles";

export default function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (f: { email: string; password: string }) => login(f.email, f.password),
    onSuccess: (staff) => {
      queryClient.setQueryData(meQuery.queryKey, staff);
      router.replace("/");
    },
  });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        mutation.mutate({ email: String(form.get("email")), password: String(form.get("password")) });
      }}
    >
      <label className="flex flex-col gap-1 text-sm font-medium">
        Email
        <input name="email" type="email" autoComplete="username" required className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Password
        <input name="password" type="password" autoComplete="current-password" required className={input} />
      </label>
      {mutation.error && (
        <p role="alert" className="text-sm text-red-600">
          {mutation.error instanceof ApiError ? mutation.error.message : "Can't reach the server. Try again."}
        </p>
      )}
      <button
        type="submit"
        disabled={mutation.isPending}
        className={primaryButton}
      >
        {mutation.isPending ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
