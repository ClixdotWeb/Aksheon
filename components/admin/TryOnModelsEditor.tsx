"use client";

import { saveTryOnModels } from "@/app/admin/(panel)/contents/actions";
import { ImagesEditor, type Img } from "./editors";
import { ActionForm, SubmitButton } from "./forms";
import { Card } from "./ui";

/** The try-on models: photographs in order, each with the line a shopper reads under it. */
export function TryOnModelsEditor({ current }: { current: Img[] }) {
  return (
    <ActionForm action={saveTryOnModels} className="flex max-w-4xl flex-col gap-6">
      <Card title="Model photographs" bodyClassName="flex flex-col gap-4 p-5">
        <ul className="grid gap-2 text-[0.84rem] leading-relaxed text-world-muted sm:grid-cols-2">
          <li>· Full length, standing straight and facing the camera, arms a little away from the body.</li>
          <li>· Plain, fitted clothes (a vest and leggings) so the piece is drawn over a clean outline.</li>
          <li>· Even light and a plain background; portrait, at least 1000 px tall.</li>
          <li>· Under each, a short line for shoppers, e.g. “Size 8 · 5′5″ · warm medium skin”.</li>
        </ul>
        <ImagesEditor name="models" label="Models" defaultValue={current} />
      </Card>
      <div>
        <SubmitButton>Save models</SubmitButton>
      </div>
    </ActionForm>
  );
}
