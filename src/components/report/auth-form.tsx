"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, CircleAlert, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { authClient } from "@/components/report/auth-client";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const isSignUp = mode === "sign-up";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }
    if (isSignUp && name.trim().length < 2) {
      setError("Enter the name you want us to use.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }
    if (isSignUp && password.length < 12) {
      setError("Use a password with at least 12 characters.");
      return;
    }

    setPending(true);
    try {
      const result = isSignUp
        ? await authClient.signUp.email({ name: name.trim(), email: email.trim(), password })
        : await authClient.signIn.email({ email: email.trim(), password });

      const failure = result.error;
      if (failure) {
        setError(failure.message ?? "We could not complete that request. Please try again.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("The service is unavailable right now. Please try again shortly.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-9 space-y-6" noValidate>
      {error ? (
        <div role="alert" className="flex gap-3 border border-ink/25 bg-danger-soft p-4">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-ink">{error}</p>
        </div>
      ) : null}

      {isSignUp ? (
        <div>
          <label htmlFor="auth-name" className="label">
            Name
          </label>
          <input
            id="auth-name"
            name="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="What should we call you?"
            className="input"
            disabled={pending}
          />
          <p className="help">This is only used inside your account, never attached to an anonymous report.</p>
        </div>
      ) : null}

      <div>
        <label htmlFor="auth-email" className="label">
          Email address
        </label>
        <input
          id="auth-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.edu.ng"
          className="input"
          disabled={pending}
        />
      </div>

      <div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="auth-password" className="label mb-0">
            Password
          </label>
          {!isSignUp ? (
            <Link href="/track" className="font-mono text-[11px] uppercase tracking-[0.08em] text-brand transition-colors hover:text-ink-strong">
              Lost access?
            </Link>
          ) : null}
        </div>
        <div className="relative">
          <input
            id="auth-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete={isSignUp ? "new-password" : "current-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={isSignUp ? "At least 12 characters" : "Your password"}
            className="input pr-11"
            disabled={pending}
          />
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted transition-colors hover:text-ink-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
        {isSignUp ? (
          <p className="help">Use at least 12 characters. A longer passphrase you can remember is even better.</p>
        ) : null}
      </div>

      <button type="submit" disabled={pending} className="btn-square w-full py-3">
        {pending ? (
          <>
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            Working…
          </>
        ) : (
          <>
            {isSignUp ? "Create account" : "Sign in"}
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>

      <p className="text-center text-sm text-muted">
        {isSignUp ? "Already have an account? " : "New to PrivGuard? "}
        <Link href={isSignUp ? "/sign-in" : "/sign-up"} className="font-medium text-brand transition-colors hover:text-ink-strong">
          {isSignUp ? "Sign in" : "Create one"}
        </Link>
      </p>
    </form>
  );
}
