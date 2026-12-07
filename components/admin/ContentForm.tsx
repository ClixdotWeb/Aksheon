"use client";

import { useState } from "react";
import type { ContentKind } from "@/lib/admin/constants";
import { ImageField, RichText } from "./editors";
import { ActionForm, FieldGrid, Input, Select, SubmitButton, type Action } from "./forms";
import { Card } from "./ui";

export type ContentValues = {
  id?: string;
  kind: ContentKind;
  title: string;
  slug: string;
  body: string;
  image: string;
  link: string;
  status: string;
  publishAt: string;
  column: string;
  subtitle: string;
  cta: string;
};

/** One entry of the storefront's content: what it holds depends on its kind. */
export function ContentForm({ values, action }: { values: ContentValues; action: Action }) {
  const [status, setStatus] = useState(values.status);
  const k = values.kind;
  const hasBody = ["PAGE", "POST", "SECTION"].includes(k);
  const hasImage = ["BANNER", "SECTION", "POST", "LOOKBOOK"].includes(k);
  const hasSlug = ["PAGE", "POST"].includes(k);

  return (
    <ActionForm action={action} className="grid gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <input type="hidden" name="kind" value={k} />
      <div className="flex min-w-0 flex-col gap-6">
        <Card title="Content">
          <div className="flex flex-col gap-5">
            <Input label={k === "ANNOUNCEMENT" ? "The line" : k === "FOOTER_LINK" ? "Link text" : "Title"} name="title" defaultValue={values.title} />
            {hasSlug && <Input label="Address" name="slug" defaultValue={values.slug} placeholder="From the title" hint={k === "POST" ? "The story's page: /journal/…" : "The page: /legal/… or /…"} />}
            {["BANNER", "SECTION"].includes(k) && <Input label="Line beneath" name="subtitle" defaultValue={values.subtitle} />}
            {hasBody && <RichText label={k === "SECTION" ? "Text" : "Body"} name="body" defaultValue={values.body} rows={k === "SECTION" ? 5 : 16} />}
            {hasImage && <ImageField name="image" label={k === "BANNER" ? "Banner image (wide)" : "Image"} defaultValue={values.image || null} />}
          </div>
        </Card>
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <Card title="Publishing">
          <div className="flex flex-col gap-4">
            <Select
              label="Status"
              name="status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={[
                ["DRAFT", "Draft: not shown"],
                ["PUBLISHED", "Published"],
                ["SCHEDULED", "Scheduled"],
              ]}
            />
            {status === "SCHEDULED" && <Input label="Publish on" name="publishAt" type="datetime-local" defaultValue={values.publishAt} hint="India time." />}
          </div>
        </Card>
        {k !== "PAGE" && k !== "POST" && (
          <Card title="Link">
            <div className="flex flex-col gap-4">
              <Input label="Goes to" name="link" defaultValue={values.link} placeholder="/elements/earth" />
              {["BANNER", "SECTION"].includes(k) && <Input label="Button" name="cta" defaultValue={values.cta} placeholder="Enter the Collection" />}
              {k === "FOOTER_LINK" && (
                <FieldGrid>
                  <Select
                    label="Column"
                    name="column"
                    defaultValue={values.column || "Client care"}
                    options={[
                      ["Collections", "Collections"],
                      ["Services", "Services"],
                      ["The house", "The house"],
                      ["Client care", "Client care"],
                    ]}
                  />
                </FieldGrid>
              )}
            </div>
          </Card>
        )}
        <div className="sticky bottom-4 z-10 rounded-[14px] border border-(--admin-line) bg-house-white/95 p-3 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.4)] backdrop-blur">
          <SubmitButton className="w-full">{values.id ? "Save" : "Create"}</SubmitButton>
        </div>
      </div>
    </ActionForm>
  );
}
