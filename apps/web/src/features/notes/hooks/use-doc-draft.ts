"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { updateNoteAction, type NoteUpdateResult } from "../actions";
import type { Note } from "../types";
import {
  areDocValuesEqual,
  docValuesIssue,
  draftFromDoc,
  valuesFromDoc,
  valuesFromDraft,
  withSavableFields,
  type DocDraft,
  type DocValues,
} from "../utils/doc-draft";

interface SavedDoc {
  values: DocValues;
  updatedAt: string;
}

function savedFromDoc(doc: Note): SavedDoc {
  return { values: valuesFromDoc(doc), updatedAt: doc.updatedAt };
}

async function sendUpdate(
  docId: string,
  values: DocValues,
  saved: SavedDoc,
): Promise<NoteUpdateResult> {
  try {
    return await updateNoteAction(docId, values, saved.values.projectId, saved.updatedAt);
  } catch {
    return { ok: false, message: "Could not reach the server." };
  }
}

/** Changes to metadata, such as the share link, do not touch the text, so the save goes on top. */
async function sendOverMetadataChanges(
  docId: string,
  values: DocValues,
  saved: SavedDoc,
): Promise<NoteUpdateResult> {
  const result = await sendUpdate(docId, values, saved);
  const latest = result.ok ? undefined : result.conflict?.latest;
  if (!latest || !areDocValuesEqual(valuesFromDoc(latest), saved.values)) return result;
  return sendUpdate(docId, values, savedFromDoc(latest));
}

/** The editor is already gone, so the toast is the only place left to recover the text. */
function warnLostEdits(title: string, content: string, reason: string) {
  toast.error(`"${title}" was not saved`, {
    description: reason,
    duration: Infinity,
    action: {
      label: "Copy my text",
      onClick: () => void navigator.clipboard.writeText(content),
    },
  });
}

/** Owns the editable copy of a doc and saves it on demand, or when the editor closes. */
export function useDocDraft(doc: Note, { isBeingDeleted = false } = {}) {
  const [prevDoc, setPrevDoc] = useState(doc);
  const [draft, setDraft] = useState<DocDraft>(() => draftFromDoc(doc));
  const [saved, setSaved] = useState<SavedDoc>(() => savedFromDoc(doc));
  const [sending, setSending] = useState<DocValues | null>(null);
  const [remoteDoc, setRemoteDoc] = useState<Note | null>(null);

  const values = useMemo(() => valuesFromDraft(draft), [draft]);
  const isDirty = !areDocValuesEqual(values, saved.values);
  const issue = isDirty ? docValuesIssue(values) : null;

  if (doc !== prevDoc) {
    setPrevDoc(doc);
    // A refresh can deliver a copy older than the last save; ignore it.
    if (doc.updatedAt >= saved.updatedAt) receiveDoc(doc);
  }

  function receiveDoc(incoming: Note) {
    const incomingValues = valuesFromDoc(incoming);
    const isKnown = [saved.values, sending, values].some(
      (known) => known !== null && areDocValuesEqual(incomingValues, known),
    );
    if (isKnown || !isDirty) {
      setSaved(savedFromDoc(incoming));
      setRemoteDoc(null);
      // Known values keep the raw draft, so a trailing space or comma survives typing.
      if (!isKnown) setDraft(draftFromDoc(incoming));
      return;
    }
    setRemoteDoc(incoming);
  }

  const inFlightRef = useRef<Promise<NoteUpdateResult> | null>(null);
  const isDiscardedRef = useRef(false);

  /** A doc that is being deleted must not be saved on leaving. */
  useEffect(() => {
    isDiscardedRef.current = isBeingDeleted;
  }, [isBeingDeleted]);

  async function save() {
    if (inFlightRef.current || !isDirty || remoteDoc) return;
    if (issue) {
      toast.error(issue);
      return;
    }

    const request = sendOverMetadataChanges(doc.id, values, saved);
    inFlightRef.current = request;
    setSending(values);
    const result = await request;
    inFlightRef.current = null;
    setSending(null);

    if (result.ok) {
      setSaved({ values, updatedAt: result.updatedAt });
      toast.success("Doc saved.");
    } else if (result.conflict?.latest) {
      setRemoteDoc(result.conflict.latest);
    } else {
      toast.error(result.message);
    }
  }

  async function saveBeforeLeaving() {
    if (isDiscardedRef.current || !isDirty) return;
    if (remoteDoc) {
      warnLostEdits(values.title, values.content, "The doc changed somewhere else.");
      return;
    }

    const pending = await inFlightRef.current;
    const base = pending?.ok && sending ? { values: sending, updatedAt: pending.updatedAt } : saved;
    const lastValues = withSavableFields(values, base.values);
    if (areDocValuesEqual(lastValues, base.values)) return;

    const result = await sendOverMetadataChanges(doc.id, lastValues, base);
    if (!result.ok) {
      warnLostEdits(values.title, values.content, result.message);
      return;
    }
    toast.success(
      `"${lastValues.title}" saved.`,
      issue ? { description: `Some changes were not saved: ${issue}` } : undefined,
    );
  }

  const saveBeforeLeavingRef = useRef(saveBeforeLeaving);
  useEffect(() => {
    saveBeforeLeavingRef.current = saveBeforeLeaving;
  });

  useEffect(() => {
    return () => void saveBeforeLeavingRef.current();
  }, []);

  useEffect(() => {
    if (!isDirty) return;

    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [isDirty]);

  const updateDraft = useCallback((patch: Partial<DocDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  }, []);

  function keepMine() {
    if (!remoteDoc) return;
    setSaved(savedFromDoc(remoteDoc));
    setRemoteDoc(null);
  }

  function loadLatest() {
    if (!remoteDoc) return;
    setDraft(draftFromDoc(remoteDoc));
    setSaved(savedFromDoc(remoteDoc));
    setRemoteDoc(null);
  }

  return {
    draft,
    values,
    updateDraft,
    isDirty,
    isSaving: sending !== null,
    hasConflict: remoteDoc !== null,
    save,
    keepMine,
    loadLatest,
  };
}
