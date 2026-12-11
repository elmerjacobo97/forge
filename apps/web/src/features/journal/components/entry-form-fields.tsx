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
import {
  JOURNAL_KIND_LABELS,
  JOURNAL_KIND_OPTIONS,
  NO_PROJECT,
  type JournalFormValues,
} from "../schemas/journal-schema";
import type { JournalProject } from "../types";

type EntryFormFieldApi = {
  name: string;
  state: {
    value: string;
    meta: { isTouched: boolean; isValid: boolean; errors: Array<{ message?: string } | undefined> };
  };
  handleBlur: () => void;
  handleChange: (value: string) => void;
};

export type EntryFormApi = {
  Field: (props: {
    name: keyof JournalFormValues;
    children: (field: EntryFormFieldApi) => React.ReactNode;
  }) => React.ReactNode | Promise<React.ReactNode>;
};

export function EntryFormFields({
  form,
  projects,
}: {
  form: EntryFormApi;
  projects: JournalProject[];
}) {
  return (
    <FieldGroup>
      <form.Field name="entryDate">
        {(field) => {
          const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
          return (
            <Field data-invalid={isInvalid}>
              <FieldLabel htmlFor={field.name}>Date</FieldLabel>
              <Input
                id={field.name}
                name={field.name}
                type="date"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
                aria-invalid={isInvalid}
              />
              {isInvalid && <FieldError errors={field.state.meta.errors} />}
            </Field>
          );
        }}
      </form.Field>

      <form.Field name="kind">
        {(field) => (
          <Field>
            <FieldLabel htmlFor={field.name}>Kind</FieldLabel>
            <Select
              value={field.state.value}
              items={JOURNAL_KIND_OPTIONS.map((kind) => ({
                value: kind,
                label: JOURNAL_KIND_LABELS[kind],
              }))}
              onValueChange={(value) => field.handleChange(value ?? "")}
            >
              <SelectTrigger id={field.name}>
                <SelectValue placeholder="Kind" />
              </SelectTrigger>
              <SelectContent>
                {JOURNAL_KIND_OPTIONS.map((kind) => (
                  <SelectItem
                    key={kind}
                    value={kind}
                  >
                    {JOURNAL_KIND_LABELS[kind]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
      </form.Field>

      <form.Field name="projectId">
        {(field) => (
          <Field>
            <FieldLabel htmlFor={field.name}>Project</FieldLabel>
            <Select
              value={field.state.value}
              items={[
                { value: NO_PROJECT, label: "No project (global)" },
                ...projects.map((project) => ({ value: project.id, label: project.name })),
              ]}
              onValueChange={(value) => field.handleChange(value ?? NO_PROJECT)}
            >
              <SelectTrigger id={field.name}>
                <SelectValue placeholder="No project" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_PROJECT}>No project (global)</SelectItem>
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

      <form.Field name="body">
        {(field) => {
          const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
          return (
            <Field data-invalid={isInvalid}>
              <FieldLabel htmlFor={field.name}>What happened</FieldLabel>
              <InputGroup className="overflow-hidden">
                <InputGroupTextarea
                  id={field.name}
                  name={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="e.g. Met with the client about the launch date"
                  rows={4}
                  className="min-h-24 max-h-48 resize-none overflow-y-auto"
                  aria-invalid={isInvalid}
                />
              </InputGroup>
              {isInvalid && <FieldError errors={field.state.meta.errors} />}
            </Field>
          );
        }}
      </form.Field>
    </FieldGroup>
  );
}
