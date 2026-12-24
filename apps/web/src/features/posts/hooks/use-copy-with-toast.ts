import { toast } from "sonner";

import { useCopy } from "@/lib/hooks/use-copy";

/** Copies a text and says whether it worked, so every copy action of a post reads the same. */
export function useCopyWithToast() {
  const { copied, copy } = useCopy();

  async function copyWithToast(label: string, text: string) {
    if (await copy(text)) toast.success(`${label} copied.`);
    else toast.error(`Could not copy the ${label.toLowerCase()}.`);
  }

  return { copied, copyWithToast };
}
