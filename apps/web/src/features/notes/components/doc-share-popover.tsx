"use client";

import { disableShareAction, enableShareAction } from "../actions";
import type { Note } from "../types";
import { SharePopover } from "./share-popover";

export function DocSharePopover({ doc }: { doc: Note }) {
  const sharePath = doc.sharedAt && doc.shareToken ? `/s/${doc.shareToken}` : null;

  return (
    <SharePopover
      sharePath={sharePath}
      triggerLabel={sharePath ? "Shared" : "Share"}
      title="Public read-only link"
      description={
        doc.projectId
          ? "Anyone with the link can read and leave comments. The doc also appears on its project link."
          : "Anyone with the link can read and leave comments."
      }
      onEnable={(options) => enableShareAction(doc.id, options)}
      onDisable={() => disableShareAction(doc.id)}
    />
  );
}
