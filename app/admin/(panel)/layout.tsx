import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { CUSTOM_WAITING, ROLE_LABEL, SECTIONS, TO_SHIP } from "@/lib/admin/constants";
import { signOut } from "@/app/admin/actions";
import { AdminShell, type NavItem } from "@/components/admin/Shell";

// Every admin page is read fresh for the signed-in person: nothing here is built ahead of time.
export const instant = false;

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdmin();
  const [toShip, returns, enquiries, early, custom] = await Promise.all([
    db.order.count({ where: TO_SHIP }),
    db.returnRequest.count({ where: { status: "REQUESTED" } }),
    db.enquiry.count({ where: { status: "NEW" } }),
    db.earlyOrderRequest.count({ where: { status: "REQUESTED" } }),
    db.orderItem.count({ where: CUSTOM_WAITING }),
  ]);
  // Custom orders: pieces waiting for the atelier to begin, and early requests to answer.
  const badges: Partial<Record<string, number>> = { orders: toShip, returns, enquiries, custom: custom + early };
  const items: NavItem[] = SECTIONS.filter((s) => admin.sections.includes(s.id)).map((s) => ({ ...s, badge: badges[s.id] }));
  return (
    <AdminShell items={items} admin={{ name: admin.name, role: ROLE_LABEL[admin.role] }} signOut={signOut}>
      {children}
    </AdminShell>
  );
}
