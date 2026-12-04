"use server";

import { getAdmin } from "@/lib/admin/auth";
import { attempt, fail, ok } from "@/lib/admin/result";
import { saveImage } from "@/lib/admin/upload";

/** Photographs from any admin form (products, categories, content): stored, and their addresses returned. */
export async function uploadImages(form: FormData) {
  return attempt(async () => {
    const admin = await getAdmin();
    if (!admin || !["products", "categories", "contents", "settings"].some((s) => admin.sections.includes(s as never))) return fail("You do not have access to uploads.");
    const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    if (!files.length) return fail("Choose an image first.");
    if (files.length > 20) return fail("Up to 20 images at a time, please.");
    const paths: string[] = [];
    for (const file of files) paths.push(await saveImage(file));
    return ok(paths.length === 1 ? "Image uploaded." : `${paths.length} images uploaded.`, { data: paths });
  });
}
