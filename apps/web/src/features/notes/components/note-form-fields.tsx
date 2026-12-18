import { Field, FieldLabel, FieldError, FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupTextarea } from "@/components/ui/input-group";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { NO_PROJECT, NO_STATUS, type NoteSchema } from "../schemas/note-schema";
import { DOC_KINDS, DOC_STATUSES, type NoteProject } from "../types";
import { DOC_KIND_LABELS, DOC_STATUS_LABELS } from "../utils/doc-meta";

type NoteFormFieldApi = {
  name: string;
  state: {
    value: string;
    meta: { isTouched: boolean; isValid: boolean; errors: Array<{ message?: string } | undefined> };
  };
  handleBlur: () => void;
  handleChange: (value: string) => void;
};

export type NoteFormApi = {
  Field: (props: {
    name: keyof NoteSchema;
    children: (field: NoteFormFieldApi) => React.ReactNode;
  }) => React.ReactNode | Promise<React.ReactNode>;
  getFieldValue?: (name: keyof NoteSchema) => string;
  setFieldValue?: (name: keyof NoteSchema, value: string) => void;
};

export function NoteFormFields({
  form,
  projects,
  lockedProjectId,
}: {
  form: NoteFormApi;
  projects: NoteProject[];
  lockedProjectId?: string;
}) {
  return (
    <FieldGroup>
      <form.Field name="title">
        {(field) => {
          const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
          return (
            <Field data-invalid={isInvalid}>
              <FieldLabel htmlFor={field.name}>Title</FieldLabel>
              <Input
                id={field.name}
                name={field.name}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
                placeholder="e.g. Auth Architecture Spec"
                autoComplete="off"
                aria-invalid={isInvalid}
              />
              {isInvalid && <FieldError errors={field.state.meta.errors} />}
            </Field>
          );
        }}
      </form.Field>

      <div className="grid grid-cols-2 gap-3">
        <form.Field name="kind">
          {(field) => (
            <Field>
              <FieldLabel htmlFor={field.name}>Type</FieldLabel>
              <Select
                value={field.state.value}
                items={DOC_KINDS.map((k) => ({ value: k, label: DOC_KIND_LABELS[k] }))}
                onValueChange={(value) => {
                  const nextKind = value ?? "note";
                  field.handleChange(nextKind);
                  if (nextKind === "spec" && form.getFieldValue?.("status") === NO_STATUS) {
                    form.setFieldValue?.("status", "draft");
                  }
                }}
              >
                <SelectTrigger id={field.name}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOC_KINDS.map((k) => (
                    <SelectItem
                      key={k}
                      value={k}
                    >
                      {DOC_KIND_LABELS[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        </form.Field>

        <form.Field name="status">
          {(field) => (
            <Field>
              <FieldLabel htmlFor={field.name}>Status</FieldLabel>
              <Select
                value={field.state.value}
                items={[
                  { value: NO_STATUS, label: "No status" },
                  ...DOC_STATUSES.map((s) => ({ value: s, label: DOC_STATUS_LABELS[s] })),
                ]}
                onValueChange={(value) => field.handleChange(value ?? NO_STATUS)}
              >
                <SelectTrigger id={field.name}>
                  <SelectValue placeholder="No status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_STATUS}>No status</SelectItem>
                  {DOC_STATUSES.map((s) => (
                    <SelectItem
                      key={s}
                      value={s}
                    >
                      {DOC_STATUS_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        </form.Field>
      </div>

      {!lockedProjectId ? (
        <form.Field name="projectId">
          {(field) => (
            <Field>
              <FieldLabel htmlFor={field.name}>Project</FieldLabel>
              <Select
                value={field.state.value}
                items={[
                  { value: NO_PROJECT, label: "Personal (no project)" },
                  ...projects.map((project) => ({ value: project.id, label: project.name })),
                ]}
                onValueChange={(value) => field.handleChange(value ?? NO_PROJECT)}
              >
                <SelectTrigger id={field.name}>
                  <SelectValue placeholder="Personal" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_PROJECT}>Personal (no project)</SelectItem>
                  {projects.map((project) => (
                    <SelectItem
                      key={project.id}
                      value={project.id}
                    >
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        </form.Field>
      ) : null}

      <form.Field name="content">
        {(field) => {
          const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
          return (
            <Field data-invalid={isInvalid}>
              <FieldLabel htmlFor={field.name}>Content (markdown)</FieldLabel>
              <InputGroup className="overflow-hidden">
                <InputGroupTextarea
                  id={field.name}
                  name={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="Write your spec, meeting summary, or decision in Markdown…"
                  rows={8}
                  className="min-h-48 max-h-64 resize-none overflow-y-auto font-mono"
                  aria-invalid={isInvalid}
                />
              </InputGroup>
              {isInvalid && <FieldError errors={field.state.meta.errors} />}
            </Field>
          );
        }}
      </form.Field>

      <form.Field name="tagsString">
        {(field) => (
          <Field>
            <FieldLabel htmlFor={field.name}>Tags</FieldLabel>
            <Input
              id={field.name}
              name={field.name}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="spec, architecture, api"
            />
          </Field>
        )}
      </form.Field>
    </FieldGroup>
  );
}
