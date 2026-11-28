"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createAuthClient } from "better-auth/react";
import { LogOut } from "lucide-react";

const authClient = createAuthClient();

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    try {
      await authClient.signOut();
    } finally {
      router.replace("/sign-in");
      router.refresh();
    }
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      title="Sign out"
      className={`inline-flex items-center gap-2 rounded-[var(--radius-sm)] border border-line bg-surface text-sm font-medium text-muted transition-colors hover:border-danger/40 hover:text-danger disabled:opacity-60 ${
        compact ? "size-9 justify-center p-0" : "px-3 py-2"
      }`}
    >
      <LogOut size={16} strokeWidth={1.8} aria-hidden="true" />
      {compact ? <span className="sr-only">Sign out</span> : pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
