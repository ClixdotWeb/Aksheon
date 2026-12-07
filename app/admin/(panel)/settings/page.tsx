import type { Metadata } from "next";
import Link from "next/link";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { ROLE_LABEL, ROLE_SECTIONS, ROLES, SECTIONS, type Role } from "@/lib/admin/constants";
import { ago, dateTime } from "@/lib/admin/format";
import { readList } from "@/lib/admin/list";
import { getSetting } from "@/lib/admin/log";
import { DataTable } from "@/components/admin/DataTable";
import { ImageField } from "@/components/admin/editors";
import { ActionForm, Checkbox, FieldGrid, Input, Select, SubmitButton, Textarea, Toggle } from "@/components/admin/forms";
import { PlusIcon, SettingsIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { TableToolbar } from "@/components/admin/TableToolbar";
import { Tabs } from "@/components/admin/Tabs";
import { Badge, ButtonLink, Card, EmptyState } from "@/components/admin/ui";
import { saveAdminUser, saveEmails, saveMaintenance, savePayments, saveSocialSeo, saveStore, saveTax } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Settings" };

const TABS = { store: "Store", tax: "Currency & tax", payments: "Payments", emails: "Emails", social: "Social & SEO", maintenance: "Maintenance", users: "Admin users", activity: "Activity" } as const;
type Tab = keyof typeof TABS;

export default async function SettingsPage({ searchParams }: PageProps<"/admin/settings">) {
  const admin = await requireAdmin("settings");
  const sp = await searchParams;
  const tab = (Object.keys(TABS) as Tab[]).includes(sp.tab as Tab) ? (sp.tab as Tab) : "store";
  const maintenance = await getSetting("maintenance", { enabled: false, message: "" });
  return (
    <>
      <PageHeader title="Settings" subtitle="How the house runs: its details, payments, messages, and who may look after it." />
      <PageBody className="flex flex-col gap-6">
        {maintenance.enabled && <p className="rounded-[12px] border border-house-gold/40 bg-house-gold/10 px-5 py-3 text-[0.9rem]">Maintenance mode is on: visitors see the maintenance message.</p>}
        <Tabs current={tab} tabs={(Object.entries(TABS) as [Tab, string][]).map(([id, label]) => ({ id, label, href: `/admin/settings?tab=${id}` }))} />
        <div className="max-w-4xl">
          {tab === "store" && <Store />}
          {tab === "tax" && <Tax />}
          {tab === "payments" && <Payments />}
          {tab === "emails" && <Emails />}
          {tab === "social" && <Social />}
          {tab === "maintenance" && <Maintenance value={maintenance} />}
          {tab === "users" && <Users edit={String(sp.edit ?? "")} me={admin.id} myRole={admin.role} />}
        </div>
        {tab === "activity" && <Activity sp={sp} />}
      </PageBody>
    </>
  );
}

async function Store() {
  const s = await getSetting("store", { name: "", tagline: "", logo: "", favicon: "", email: "", phone: "", address: "", gstin: "" });
  return (
    <Card title="Store details">
      <ActionForm action={saveStore} className="flex flex-col gap-5">
        <FieldGrid>
          <Input label="Name" name="name" defaultValue={s.name} />
          <Input label="Endorsement" name="tagline" defaultValue={s.tagline} />
        </FieldGrid>
        <FieldGrid>
          <ImageField name="logo" label="Logo" defaultValue={s.logo} />
          <ImageField name="favicon" label="Favicon (square)" defaultValue={s.favicon} />
        </FieldGrid>
        <FieldGrid>
          <Input label="Contact email" name="email" type="email" defaultValue={s.email} />
          <Input label="Contact phone" name="phone" defaultValue={s.phone} />
        </FieldGrid>
        <Textarea label="Address" name="address" rows={3} defaultValue={s.address} hint="Printed on invoices." />
        <Input label="GSTIN" name="gstin" defaultValue={s.gstin} hint="Printed on tax invoices." />
        <div>
          <SubmitButton>Save</SubmitButton>
        </div>
      </ActionForm>
    </Card>
  );
}

async function Tax() {
  const t = await getSetting("tax", { currency: "INR", pricesIncludeTax: true, rates: [] as { name: string; rate: number }[] });
  const rows = [...t.rates, { name: "", rate: 0 }, { name: "", rate: 0 }];
  return (
    <Card title="Currency & GST">
      <ActionForm action={saveTax} className="flex flex-col gap-5">
        <FieldGrid>
          <Select
            label="Currency"
            name="currency"
            defaultValue={t.currency}
            options={[
              ["INR", "Indian rupee (₹)"],
              ["USD", "US dollar"],
              ["EUR", "Euro"],
              ["GBP", "Pound sterling"],
              ["AED", "UAE dirham"],
            ]}
          />
        </FieldGrid>
        <Toggle label="Prices include GST" name="pricesIncludeTax" defaultChecked={t.pricesIncludeTax} hint="As the house shows them: “Inclusive of all taxes”." />
        <div>
          <p className="mb-2 text-[0.7rem] font-medium uppercase tracking-[0.1em] text-world-muted">GST rates</p>
          <div className="flex flex-col gap-2">
            {rows.map((r, i) => (
              <div key={i} className="grid grid-cols-[1fr_7rem] gap-2">
                <input name="rateName" defaultValue={r.name} placeholder="e.g. Apparel above ₹ 2,500" aria-label="Rate name" className="min-h-10 rounded-[10px] border border-world-text/[0.14] bg-house-white px-3.5 text-[0.9rem] outline-none focus:border-house-gold-deep" />
                <input name="rateValue" defaultValue={r.name ? String(r.rate) : ""} placeholder="%" inputMode="decimal" aria-label="Rate in percent" className="min-h-10 rounded-[10px] border border-world-text/[0.14] bg-house-white px-3.5 text-[0.9rem] outline-none focus:border-house-gold-deep" />
              </div>
            ))}
          </div>
          <p className="mt-2 text-[0.78rem] text-world-muted">Leave a name empty to remove a rate.</p>
        </div>
        <div>
          <SubmitButton>Save</SubmitButton>
        </div>
      </ActionForm>
    </Card>
  );
}

async function Payments() {
  const p = await getSetting("payments", { razorpay: { enabled: false, keyId: "", keySecret: "", mode: "test" }, stripe: { enabled: false, publishableKey: "", secretKey: "", mode: "test" }, cod: { enabled: true, maxOrder: 50000 } });
  const mode = [
    ["test", "Test"],
    ["live", "Live"],
  ] as const;
  return (
    <ActionForm action={savePayments} className="flex flex-col gap-6">
      <Card title="Razorpay (India: UPI, cards, net banking, EMI)">
        <div className="flex flex-col gap-5">
          <Toggle label="Take payments with Razorpay" name="razorpay" defaultChecked={p.razorpay.enabled} />
          <FieldGrid cols={3}>
            <Input label="Key ID" name="razorpayKeyId" defaultValue={p.razorpay.keyId} autoComplete="off" />
            <Input label="Key secret" name="razorpaySecret" type="password" placeholder={p.razorpay.keySecret ? "Saved: leave empty to keep" : ""} autoComplete="off" />
            <Select label="Mode" name="razorpayMode" defaultValue={p.razorpay.mode} options={mode} />
          </FieldGrid>
        </div>
      </Card>
      <Card title="Stripe (international cards)">
        <div className="flex flex-col gap-5">
          <Toggle label="Take payments with Stripe" name="stripe" defaultChecked={p.stripe.enabled} />
          <FieldGrid cols={3}>
            <Input label="Publishable key" name="stripeKey" defaultValue={p.stripe.publishableKey} autoComplete="off" />
            <Input label="Secret key" name="stripeSecret" type="password" placeholder={p.stripe.secretKey ? "Saved: leave empty to keep" : ""} autoComplete="off" />
            <Select label="Mode" name="stripeMode" defaultValue={p.stripe.mode} options={mode} />
          </FieldGrid>
        </div>
      </Card>
      <Card title="Cash on delivery">
        <div className="flex flex-col gap-5">
          <Toggle label="Offer cash on delivery" name="cod" defaultChecked={p.cod.enabled} hint="Only in shipping zones that allow it." />
          <FieldGrid>
            <Input label="Up to an order of (₹)" name="codMax" inputMode="numeric" defaultValue={String(p.cod.maxOrder)} />
          </FieldGrid>
        </div>
      </Card>
      <div>
        <SubmitButton>Save payment settings</SubmitButton>
      </div>
    </ActionForm>
  );
}

async function Emails() {
  const e = await getSetting("emails", {} as Record<string, { subject: string; body: string }>);
  const list = [
    ["orderPlaced", "Order placed"],
    ["orderShipped", "Order shipped"],
    ["orderDelivered", "Order delivered"],
    ["refund", "Refund"],
  ] as const;
  return (
    <ActionForm action={saveEmails} className="flex flex-col gap-6">
      <p className="text-[0.9rem] text-world-muted">
        Words in double braces are filled in for each customer: <code>{"{{name}}"}</code>, <code>{"{{order}}"}</code>, <code>{"{{courier}}"}</code>, <code>{"{{tracking}}"}</code>, <code>{"{{amount}}"}</code>. Sent once a mail service is connected.
      </p>
      {list.map(([k, label]) => (
        <Card key={k} title={label}>
          <div className="flex flex-col gap-4">
            <Input label="Subject" name={`${k}Subject`} defaultValue={e[k]?.subject ?? ""} />
            <Textarea label="Message" name={`${k}Body`} rows={6} defaultValue={e[k]?.body ?? ""} />
          </div>
        </Card>
      ))}
      <div>
        <SubmitButton>Save templates</SubmitButton>
      </div>
    </ActionForm>
  );
}

async function Social() {
  const [s, seo] = await Promise.all([getSetting("social", { instagram: "", facebook: "", pinterest: "", youtube: "", whatsapp: "" }), getSetting("seo", { title: "", description: "", ogImage: "" })]);
  return (
    <ActionForm action={saveSocialSeo} className="flex flex-col gap-6">
      <Card title="Social links">
        <div className="flex flex-col gap-5">
          <FieldGrid>
            <Input label="Instagram" name="instagram" defaultValue={s.instagram} placeholder="https://instagram.com/…" />
            <Input label="Facebook" name="facebook" defaultValue={s.facebook} />
            <Input label="Pinterest" name="pinterest" defaultValue={s.pinterest} />
            <Input label="YouTube" name="youtube" defaultValue={s.youtube} />
          </FieldGrid>
          <Input label="WhatsApp number" name="whatsapp" defaultValue={s.whatsapp} placeholder="+91 …" />
        </div>
      </Card>
      <Card title="Search engines (the defaults)">
        <div className="flex flex-col gap-5">
          <Input label="Title" name="seoTitle" defaultValue={seo.title} hint="Up to about 60 characters." />
          <Textarea label="Description" name="seoDescription" rows={3} defaultValue={seo.description} hint="Up to about 155 characters." />
          <ImageField name="ogImage" label="Sharing image (1200 × 630)" defaultValue={seo.ogImage} />
        </div>
      </Card>
      <div>
        <SubmitButton>Save</SubmitButton>
      </div>
    </ActionForm>
  );
}

function Maintenance({ value }: { value: { enabled: boolean; message: string } }) {
  return (
    <Card title="Maintenance mode">
      <ActionForm action={saveMaintenance} confirm={{ title: "Change maintenance mode?", body: "When it is on, visitors see only the message below. The admin keeps working.", label: "Save" }} className="flex flex-col gap-5">
        <Toggle label="Show the maintenance message instead of the shop" name="enabled" defaultChecked={value.enabled} />
        <Textarea label="Message" name="message" rows={3} defaultValue={value.message} />
        <div>
          <SubmitButton>Save</SubmitButton>
        </div>
      </ActionForm>
    </Card>
  );
}

async function Users({ edit, me, myRole }: { edit: string; me: string; myRole: Role }) {
  const users = await db.adminUser.findMany({ orderBy: [{ active: "desc" }, { createdAt: "asc" }] });
  const u = edit && edit !== "new" ? users.find((x) => x.id === edit) : undefined;
  const chosen = u ? readJson<string[]>(u.permissions, []) : [];
  const role = (u?.role ?? "STAFF") as Role;
  return (
    <div className="flex flex-col gap-6">
      <Card title="Who can sign in" action={<ButtonLink href="/admin/settings?tab=users&edit=new" small variant="primary"><PlusIcon /> Add person</ButtonLink>} bodyClassName="px-5 py-2 md:px-6">
        <ul>
          {users.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-world-text/6 py-3.5 last:border-0">
              <Link href={`/admin/settings?tab=users&edit=${x.id}`} scroll={false} className="min-w-0 flex-1">
                <span className="block hover:underline">
                  {x.name} {x.id === me && <span className="text-world-muted">(you)</span>}
                </span>
                <span className="block text-[0.82rem] text-world-muted">
                  {x.email} · {x.lastLoginAt ? `last in ${ago(x.lastLoginAt)}` : "never signed in"}
                </span>
              </Link>
              <Badge tone={x.role === "OWNER" ? "ink" : x.role === "MANAGER" ? "gold" : "neutral"}>{ROLE_LABEL[x.role as Role]}</Badge>
              {!x.active && <Badge tone="bad">Deactivated</Badge>}
            </li>
          ))}
        </ul>
      </Card>
      {(edit === "new" || u) && (
        <Card key={u?.id ?? "new"} title={u ? `Edit ${u.name}` : "Add a person"} action={<Link href="/admin/settings?tab=users" scroll={false} className="text-[0.84rem] text-world-muted hover:text-world-text">Close</Link>}>
          <ActionForm action={saveAdminUser} className="flex flex-col gap-5">
            {u && <input type="hidden" name="id" value={u.id} />}
            <FieldGrid>
              <Input label="Name" name="name" defaultValue={u?.name} />
              <Input label="Email" name="email" type="email" defaultValue={u?.email} autoComplete="off" />
            </FieldGrid>
            <FieldGrid>
              <Select label="Role" name="role" defaultValue={role} options={ROLES.filter((r) => myRole === "OWNER" || r !== "OWNER").map((r) => [r, ROLE_LABEL[r]] as const)} hint="Owners open everything, and are the only ones who can add Owners." />
              <Input label={u ? "New password (optional)" : "First password"} name="password" type="password" autoComplete="new-password" hint="At least 10 characters, with letters and a number." />
            </FieldGrid>
            <div>
              <p className="mb-1 text-[0.7rem] font-medium uppercase tracking-[0.1em] text-world-muted">Sections they may open</p>
              <p className="mb-2 text-[0.8rem] text-world-muted">Tick none to use the role&rsquo;s own (Manager: all but Settings; Staff: {ROLE_SECTIONS.STAFF.length} day-to-day sections). Not used for Owners.</p>
              <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
                {SECTIONS.map((s) => (
                  <Checkbox key={s.id} label={s.label} name="sections" value={s.id} defaultChecked={chosen.includes(s.id)} />
                ))}
              </div>
            </div>
            {u && u.id !== me && <Toggle label="Can sign in" name="active" defaultChecked={u.active} hint="Turn off to remove their access at once." />}
            {u && u.id === me && <input type="hidden" name="active" value="on" />}
            <div>
              <SubmitButton>{u ? "Save" : "Add person"}</SubmitButton>
            </div>
          </ActionForm>
        </Card>
      )}
    </div>
  );
}

async function Activity({ sp }: { sp: Awaited<PageProps<"/admin/settings">["searchParams"]> }) {
  const s = readList(sp, ["createdAt"] as const, "createdAt");
  const where = {
    ...(s.get("who") && { adminId: s.get("who") }),
    ...(s.get("entity") && { entity: s.get("entity") }),
    ...(s.q && { OR: [{ action: { contains: s.q } }, { detail: { contains: s.q } }] }),
  };
  const [total, rows, people, entities] = await Promise.all([
    db.activityLog.count({ where }),
    db.activityLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: s.skip, take: s.take }),
    db.adminUser.findMany({ select: { id: true, name: true } }),
    db.activityLog.groupBy({ by: ["entity"], _count: true }),
  ]);
  return (
    <div>
      <TableToolbar
        search="What was done"
        filters={[
          { name: "who", label: "Who", options: people.map((p) => [p.id, p.name] as const) },
          { name: "entity", label: "What", options: entities.map((e) => [e.entity, e.entity] as const) },
        ]}
      />
      <DataTable
        caption="Activity"
        total={total}
        page={s.page}
        pageSize={s.pageSize}
        columns={[
          { key: "when", label: "When" },
          { key: "who", label: "Who" },
          { key: "what", label: "What" },
          { key: "detail", label: "Detail", from: "md" },
        ]}
        rows={rows.map((a) => ({
          id: a.id,
          cells: {
            when: <span className="text-world-muted">{dateTime(a.createdAt)}</span>,
            who: a.adminName,
            what: a.action,
            detail: <span className="block max-w-[28rem] truncate text-world-muted">{a.detail ?? "—"}</span>,
          },
        }))}
        empty={<EmptyState icon={<SettingsIcon />} title="Nothing recorded yet" body="Every change made in the admin is recorded here: who, what and when." />}
      />
    </div>
  );
}
