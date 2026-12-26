import type { ComponentProps, ReactElement } from "react";
import { render } from "@testing-library/react";

import { AuthUserProvider } from "@/features/auth/components/auth-user-provider";
import { DocsProvider } from "@/features/notes/components/docs-provider";

type DocsScreen = Omit<ComponentProps<typeof DocsProvider>, "children">;

const user = { id: "user-1", email: "dev@example.com", name: "Dev", avatarUrl: null };

const emptyScreen: DocsScreen = {
  filters: { q: "", tag: "all", project: "all", kind: "all", status: "all", doc: undefined },
  tags: [],
  projects: [],
  preferences: { listHidden: "", openGroups: "" },
};

/** Renders a part of the Docs screen with the providers its page gives it. */
export function renderInDocs(ui: ReactElement, screen: Partial<DocsScreen> = {}) {
  return render(ui, {
    wrapper: ({ children }) => (
      <AuthUserProvider user={user}>
        <DocsProvider
          {...emptyScreen}
          {...screen}
        >
          {children}
        </DocsProvider>
      </AuthUserProvider>
    ),
  });
}
