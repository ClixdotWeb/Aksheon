import { ButtonLink, EmptyState } from "@/components/admin/ui";

export default function AdminNotFound() {
  return (
    <div className="px-4 py-10 md:px-8">
      <EmptyState title="Nothing here" body="It may have been deleted, or the address is not quite right." action={<ButtonLink href="/admin" variant="primary">Back to the dashboard</ButtonLink>} />
    </div>
  );
}
