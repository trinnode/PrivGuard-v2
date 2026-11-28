import { AppShell } from "@/components/app/app-shell";
import { navFor, requireViewer } from "@/components/app/access";

export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireViewer();
  return <AppShell viewer={navFor(viewer)}>{children}</AppShell>;
}
