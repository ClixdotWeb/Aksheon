import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { ROLE_LABEL } from "@/lib/admin/constants";
import { ActionForm, Input, SubmitButton } from "@/components/admin/forms";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { Card, Detail } from "@/components/admin/ui";
import { changeOwnPassword } from "../settings/actions";

export const instant = false;
export const metadata: Metadata = { title: "Your account" };

// Anyone signed in: who they are here, and a new password.
export default async function AccountPage() {
  const admin = await requireAdmin();
  return (
    <>
      <PageHeader title="Your account" subtitle="Your details in the admin, and your password." />
      <PageBody className="grid max-w-4xl gap-6 lg:grid-cols-2">
        <Card title="You">
          <dl>
            <Detail label="Name">{admin.name}</Detail>
            <Detail label="Email">{admin.email}</Detail>
            <Detail label="Role">{ROLE_LABEL[admin.role]}</Detail>
          </dl>
        </Card>
        <Card title="Change password">
          <ActionForm action={changeOwnPassword} reset className="flex flex-col gap-4">
            <Input label="Current password" name="current" type="password" autoComplete="current-password" />
            <Input label="New password" name="next" type="password" autoComplete="new-password" hint="At least 10 characters, with letters and a number." />
            <Input label="New password again" name="confirm" type="password" autoComplete="new-password" />
            <div>
              <SubmitButton>Change password</SubmitButton>
            </div>
          </ActionForm>
        </Card>
      </PageBody>
    </>
  );
}
