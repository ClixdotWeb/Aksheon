"use client";

import { useSearchParams } from "next/navigation";
import { ActionForm, Input, SubmitButton } from "@/components/admin/forms";
import { signIn } from "../actions";

export function SignInForm() {
  const next = useSearchParams().get("next") ?? "";
  return (
    <ActionForm action={signIn} className="mt-10 flex flex-col gap-5">
      <input type="hidden" name="next" value={next} />
      <Input label="Email" name="email" type="email" autoComplete="username" required autoFocus />
      <Input label="Password" name="password" type="password" autoComplete="current-password" required />
      <SubmitButton className="mt-2 min-h-12 w-full">Sign in</SubmitButton>
      <p className="text-center text-[0.84rem] text-world-muted">Forgotten your password? Ask the house&rsquo;s owner to set a new one.</p>
    </ActionForm>
  );
}
