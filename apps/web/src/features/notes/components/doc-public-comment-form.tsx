"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { addPublicDocCommentAction } from "../share-actions";

interface DocPublicCommentFormProps {
  token: string;
}

export function DocPublicCommentForm({ token }: DocPublicCommentFormProps) {
  const [authorName, setAuthorName] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await addPublicDocCommentAction(token, {
        authorName,
        body,
      });

      if (!result.ok) {
        setError(result.message);
        return;
      }

      setBody("");
      toast.success("Comment posted.");
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-xl border border-border bg-card p-4"
    >
      <div className="space-y-1.5">
        <Label
          htmlFor="public-comment-author"
          className="text-xs"
        >
          Your name
        </Label>
        <Input
          id="public-comment-author"
          value={authorName}
          onChange={(event) => setAuthorName(event.target.value)}
          placeholder="e.g. Jane Doe"
          maxLength={80}
          disabled={isPending}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label
          htmlFor="public-comment-body"
          className="text-xs"
        >
          Comment
        </Label>
        <Textarea
          id="public-comment-body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Share feedback, questions, or approval notes…"
          rows={4}
          maxLength={4000}
          disabled={isPending}
          required
        />
      </div>

      {error ? (
        <p
          role="alert"
          className="text-xs text-destructive"
        >
          {error}
        </p>
      ) : null}

      <div className="flex justify-end">
        <Button
          type="submit"
          size="sm"
          disabled={isPending}
        >
          {isPending ? "Posting…" : "Post comment"}
        </Button>
      </div>
    </form>
  );
}
