import type { Metadata } from "next";
import { Toaster } from "@/components/admin/toast";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin — Akshéon" },
  robots: { index: false, follow: false },
};

// The admin (/admin): the house's own palette and type, without the storefront's frame. Text here
// does not rise in (data-text-static) and scrolls natively (data-lenis-prevent): it is a tool.
export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div data-admin data-text-static data-lenis-prevent className="min-h-svh bg-(--admin-canvas) text-world-text antialiased [font-variant-numeric:lining-nums]">
      {children}
      <Toaster />
    </div>
  );
}
