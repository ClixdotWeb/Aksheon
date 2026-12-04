import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@/lib/generated/prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { COURIERS, FULFILMENT_STATUS } from "@/lib/admin/constants";
import { date, money, orderNo } from "@/lib/admin/format";
import { readList } from "@/lib/admin/list";
import { getSetting } from "@/lib/admin/log";
import { DataTable } from "@/components/admin/DataTable";
import { ActionButton, ActionForm, FieldGrid, Input, Select, SubmitButton, Textarea, Toggle } from "@/components/admin/forms";
import { PlusIcon, ShippingIcon, TrashIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { TableToolbar } from "@/components/admin/TableToolbar";
import { Tabs } from "@/components/admin/Tabs";
import { Badge, ButtonLink, Card, EmptyState, StatusBadge } from "@/components/admin/ui";
import { deleteZone, saveShippingSettings, saveZone, toggleCod } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Shipping" };

const RATE = { FLAT: "Flat rate", WEIGHT: "By weight", FREE_ABOVE: "Free above an amount" } as const;
const TYPE = { PINCODE: "Pincodes", STATE: "States", COUNTRY: "Countries" } as const;

export default async function ShippingPage({ searchParams }: PageProps<"/admin/shipping">) {
  await requireAdmin("shipping");
  const sp = await searchParams;
  const tab = sp.tab === "shipments" ? "shipments" : sp.tab === "settings" ? "settings" : "zones";
  const inTransit = await db.order.count({ where: { fulfilmentStatus: "SHIPPED" } });
  return (
    <>
      <PageHeader title="Shipping" subtitle="Where the house delivers, what it costs, how long it takes, and what is on its way." />
      <PageBody className="flex flex-col gap-6">
        <Tabs
          current={tab}
          tabs={[
            { id: "zones", label: "Zones & rates", href: "/admin/shipping" },
            { id: "shipments", label: "Shipments", href: "/admin/shipping?tab=shipments", count: inTransit },
            { id: "settings", label: "Couriers & pickup", href: "/admin/shipping?tab=settings" },
          ]}
        />
        {tab === "zones" ? <Zones edit={String(sp.edit ?? "")} /> : tab === "shipments" ? <Shipments sp={sp} /> : <Settings />}
      </PageBody>
    </>
  );
}

async function Zones({ edit }: { edit: string }) {
  const zones = await db.shippingZone.findMany({ orderBy: { sortOrder: "asc" } });
  const z = edit && edit !== "new" ? zones.find((x) => x.id === edit) : undefined;
  const rateLine = (x: (typeof zones)[number]) => (x.rateType === "FLAT" ? (x.rate ? money(x.rate) : "Free") : x.rateType === "WEIGHT" ? `${money(x.rate)} + ${money(x.perKg ?? 0)}/kg` : `${x.rate ? money(x.rate) : "Free"}, free above ${money(x.freeAbove ?? 0)}`);
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Card title="Zones" action={<ButtonLink href="/admin/shipping?edit=new" small variant="primary"><PlusIcon /> Add zone</ButtonLink>} bodyClassName="px-5 py-2 md:px-6">
        {zones.length === 0 ? (
          <EmptyState icon={<ShippingIcon />} title="No delivery zones" body="Add where the house delivers, with its rate and time." />
        ) : (
          <ul>
            {zones.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-world-text/6 py-4 last:border-0">
                <Link href={`/admin/shipping?edit=${x.id}`} scroll={false} className="min-w-0 flex-1">
                  <span className="block hover:underline">{x.name}</span>
                  <span className="block truncate text-[0.82rem] text-world-muted">
                    {TYPE[x.type as keyof typeof TYPE]}: {x.regions}
                  </span>
                  <span className="block text-[0.82rem] text-world-muted">
                    {rateLine(x)} · {x.minDays}–{x.maxDays} days
                  </span>
                </Link>
                {!x.active && <Badge>Off</Badge>}
                <ActionButton action={toggleCod} values={{ id: x.id }} variant={x.codEnabled ? "primary" : "outline"}>
                  COD {x.codEnabled ? "on" : "off"}
                </ActionButton>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {(edit === "new" || z) && (
        <Card key={z?.id ?? "new"} title={z ? `Edit ${z.name}` : "New zone"} action={<Link href="/admin/shipping" scroll={false} className="text-[0.84rem] text-world-muted hover:text-world-text">Close</Link>} className="self-start">
          <ActionForm action={saveZone} className="flex flex-col gap-5">
            {z && <input type="hidden" name="id" value={z.id} />}
            <Input label="Name" name="name" defaultValue={z?.name} placeholder="e.g. South India" />
            <Select label="Made of" name="type" defaultValue={z?.type ?? "STATE"} options={Object.entries(TYPE)} />
            <Textarea label="Which" name="regions" rows={2} defaultValue={z?.regions} hint="Separated by commas. Pincodes may end in * for a whole area (400*); countries by code (IN, US)." />
            <Select label="Rate" name="rateType" defaultValue={z?.rateType ?? "FLAT"} options={Object.entries(RATE)} />
            <FieldGrid cols={3}>
              <Input label="Charge (₹)" name="rate" inputMode="numeric" defaultValue={String(z?.rate ?? 0)} />
              <Input label="Per kg (₹)" name="perKg" inputMode="numeric" defaultValue={z?.perKg?.toString() ?? ""} />
              <Input label="Free above (₹)" name="freeAbove" inputMode="numeric" defaultValue={z?.freeAbove?.toString() ?? ""} />
            </FieldGrid>
            <FieldGrid>
              <Input label="Fastest (days)" name="minDays" inputMode="numeric" defaultValue={String(z?.minDays ?? 2)} />
              <Input label="Slowest (days)" name="maxDays" inputMode="numeric" defaultValue={String(z?.maxDays ?? 5)} />
            </FieldGrid>
            <Toggle label="Cash on delivery" name="codEnabled" defaultChecked={z?.codEnabled ?? true} />
            <Toggle label="Zone in use" name="active" defaultChecked={z?.active ?? true} />
            <SubmitButton>{z ? "Save zone" : "Add zone"}</SubmitButton>
          </ActionForm>
          {z && (
            <div className="mt-5 border-t border-world-text/8 pt-5">
              <ActionButton action={deleteZone} values={{ id: z.id }} variant="danger" confirm={{ title: `Delete ${z.name}?`, body: "Customers there can no longer choose delivery unless another zone covers them.", label: "Delete", danger: true }}>
                <TrashIcon /> Delete zone
              </ActionButton>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

async function Shipments({ sp }: { sp: Awaited<PageProps<"/admin/shipping">["searchParams"]> }) {
  const s = readList(sp, ["shippedAt"] as const, "shippedAt");
  const where: Prisma.OrderWhereInput = { trackingNumber: { not: null } };
  if (s.get("status")) where.fulfilmentStatus = s.get("status");
  else where.fulfilmentStatus = { in: ["SHIPPED", "DELIVERED", "RETURNED"] };
  if (s.get("courier")) where.courier = s.get("courier");
  if (s.q) where.OR = [{ trackingNumber: { contains: s.q } }, { name: { contains: s.q } }, ...(Number(s.q) ? [{ number: Number(s.q) }] : [])];
  const [total, rows] = await Promise.all([db.order.count({ where }), db.order.findMany({ where, orderBy: { shippedAt: s.dir }, skip: s.skip, take: s.take })]);
  return (
    <div>
      <TableToolbar
        search="Tracking number, order # or name"
        filters={[
          { name: "status", label: "Status", options: [["SHIPPED", "On its way"], ["DELIVERED", "Delivered"], ["RETURNED", "Returned"]] },
          { name: "courier", label: "Courier", options: COURIERS.map((c) => [c, c] as const) },
        ]}
      />
      <DataTable
        caption="Shipments"
        total={total}
        page={s.page}
        pageSize={s.pageSize}
        columns={[
          { key: "order", label: "Order" },
          { key: "to", label: "To" },
          { key: "courier", label: "Courier", from: "md" },
          { key: "tracking", label: "Tracking", from: "sm" },
          { key: "latest", label: "Latest", from: "lg" },
          { key: "status", label: "Status" },
          { key: "shippedAt", label: "Shipped", sortable: true, from: "md" },
        ]}
        rows={rows.map((o) => ({
          id: o.id,
          href: `/admin/orders/${o.id}`,
          cells: {
            order: <Link href={`/admin/orders/${o.id}`} className="tabular-nums hover:underline">{orderNo(o.number)}</Link>,
            to: (
              <span>
                {o.name}
                <span className="block text-[0.78rem] text-world-muted">{[o.state, o.pincode].filter(Boolean).join(" ")}</span>
              </span>
            ),
            courier: o.courier,
            tracking: <span className="font-mono text-[0.8rem]">{o.trackingNumber}</span>,
            latest: <span className="text-world-muted">{o.trackingStatus ?? "—"}</span>,
            status: <StatusBadge map={FULFILMENT_STATUS} value={o.fulfilmentStatus} />,
            shippedAt: <span className="text-world-muted">{date(o.shippedAt)}</span>,
          },
        }))}
        empty={<EmptyState icon={<ShippingIcon />} title="Nothing shipped yet" body="Orders appear here once a tracking number is added." />}
      />
      <p className="mt-3 text-[0.82rem] text-world-muted">Tracking updates arrive automatically once a courier is connected (Couriers & pickup).</p>
    </div>
  );
}

async function Settings() {
  const s = await getSetting("shipping", {
    pickup: { name: "", phone: "", address: "", city: "", state: "", pincode: "" } as Record<string, string>,
    couriers: { shiprocket: { enabled: false, email: "", token: "" }, delhivery: { enabled: false, token: "" } },
  });
  return (
    <ActionForm action={saveShippingSettings} className="grid gap-6 xl:grid-cols-2">
      <Card title="Pickup address">
        <div className="flex flex-col gap-5">
          <FieldGrid>
            <Input label="Name" name="pickupName" defaultValue={s.pickup.name} />
            <Input label="Phone" name="pickupPhone" defaultValue={s.pickup.phone} />
          </FieldGrid>
          <Textarea label="Address" name="address" rows={2} defaultValue={s.pickup.address} />
          <FieldGrid cols={3}>
            <Input label="City" name="city" defaultValue={s.pickup.city} />
            <Input label="State" name="state" defaultValue={s.pickup.state} />
            <Input label="Pincode" name="pincode" inputMode="numeric" defaultValue={s.pickup.pincode} />
          </FieldGrid>
        </div>
      </Card>
      <Card title="Couriers">
        <div className="flex flex-col gap-5">
          <Toggle label="Shiprocket" name="shiprocket" defaultChecked={s.couriers.shiprocket.enabled} hint="Rates, labels and tracking across couriers." />
          <FieldGrid>
            <Input label="Shiprocket email" name="shiprocketEmail" defaultValue={s.couriers.shiprocket.email} />
            <Input label="API password" name="shiprocketToken" type="password" placeholder={s.couriers.shiprocket.token ? "Saved: leave empty to keep" : ""} autoComplete="off" />
          </FieldGrid>
          <Toggle label="Delhivery" name="delhivery" defaultChecked={s.couriers.delhivery.enabled} />
          <Input label="Delhivery API token" name="delhiveryToken" type="password" placeholder={s.couriers.delhivery.token ? "Saved: leave empty to keep" : ""} autoComplete="off" />
          <p className="text-[0.82rem] text-world-muted">The connection itself (booking pickups, printing labels, live tracking) is switched on once the house&rsquo;s courier accounts are ready.</p>
          <div>
            <SubmitButton>Save</SubmitButton>
          </div>
        </div>
      </Card>
    </ActionForm>
  );
}
