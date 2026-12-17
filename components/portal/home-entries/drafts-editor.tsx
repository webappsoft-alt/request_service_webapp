"use client";

import { BellRing, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { getCrewHomeInfo, type CrewHomeInfo } from "@/lib/api/customer-portal";
import type { HomeEntryInput, HomeEntryWork } from "@/lib/api/home-entries";
import { useCachedResource } from "@/lib/client-cache";
import { formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export type EntryVariant = "labor" | "product" | "reminder";
export const VARIANT_LABEL: Record<EntryVariant, string> = {
  labor: "Labor warranty",
  product: "Product warranty",
  reminder: "Maintenance reminder",
};
export const variantOf = (entry: Pick<HomeEntryInput, "kind" | "type">): EntryVariant =>
  entry.kind === "reminder" ? "reminder" : entry.type === "product" ? "product" : "labor";

/** Same limit as the API. */
const MAX_DRAFTS = 10;
/** "Something else": not in the customer's home, so its name is typed. */
const TYPED = "typed";

/** One form. Dates are YYYY-MM-DD. */
export type EntryDraft = {
  key: string;
  variant: EntryVariant;
  title: string;
  notes: string;
  equipmentId: string;
  equipmentName: string;
  startsAt: string;
  endsAt: string;
  noEnd: boolean;
  dueAt: string;
};

let nextKey = 0;
const day = (value?: string | null) => String(value || "").slice(0, 10);
function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function newDraft(variant: EntryVariant): EntryDraft {
  return {
    key: `draft-${nextKey++}`,
    variant,
    title: "",
    notes: "",
    equipmentId: "",
    equipmentName: "",
    startsAt: variant === "reminder" ? "" : today(),
    endsAt: "",
    noEnd: false,
    dueAt: "",
  };
}

export function draftFrom(entry: HomeEntryInput): EntryDraft {
  const variant = variantOf(entry);
  return {
    ...newDraft(variant),
    title: entry.title === VARIANT_LABEL[variant] ? "" : entry.title,
    notes: entry.notes || "",
    equipmentId: entry.equipmentId || (entry.equipmentName ? TYPED : ""),
    equipmentName: entry.equipmentName || "",
    startsAt: day(entry.startsAt),
    endsAt: day(entry.endsAt),
    noEnd: variant !== "reminder" && !entry.endsAt,
    dueAt: day(entry.dueAt),
  };
}

function draftErrors(draft: EntryDraft): Partial<Record<"title" | "endsAt" | "dueAt", string>> {
  if (draft.variant === "reminder") {
    const dueAt = !draft.dueAt ? "Choose a date." : draft.dueAt < today() ? "Choose a date from today on." : "";
    return { ...(draft.title.trim() ? {} : { title: "Say what should be done." }), ...(dueAt ? { dueAt } : {}) };
  }
  if (draft.noEnd) return {};
  if (!draft.endsAt) return { endsAt: "Choose when it ends, or tick No end date." };
  return draft.startsAt && draft.endsAt < draft.startsAt ? { endsAt: "It can't end before it starts." } : {};
}

export const draftsValid = (drafts: EntryDraft[]) => drafts.every((draft) => !Object.keys(draftErrors(draft)).length);

export type HomeEquipmentOption = { id: string; name: string };

/** `equipment` = what the customer shares now: an item that is gone is sent as a typed name. */
export function draftToInput(draft: EntryDraft, equipment?: HomeEquipmentOption[]): HomeEntryInput {
  const linked =
    Boolean(draft.equipmentId) &&
    draft.equipmentId !== TYPED &&
    (!equipment || equipment.some((item) => item.id === draft.equipmentId));
  const common = {
    title: draft.title.trim() || (draft.variant === "reminder" ? "" : VARIANT_LABEL[draft.variant]),
    notes: draft.notes.trim(),
    equipmentId: linked ? draft.equipmentId : null,
    equipmentName: draft.equipmentName.trim(),
  };
  if (draft.variant === "reminder") return { kind: "reminder", ...common, dueAt: draft.dueAt };
  return {
    kind: "warranty",
    type: draft.variant,
    ...common,
    startsAt: draft.startsAt || null,
    endsAt: draft.noEnd ? null : draft.endsAt,
  };
}

/** Equipment the customer shares for this work. undefined while loading; [] when nothing is shared. */
export function useWorkEquipment(work: HomeEntryWork): HomeEquipmentOption[] | undefined {
  const kind = work.jobId ? "job" : "order";
  const id = work.jobId || work.orderId || "";
  const { data, error } = useCachedResource<CrewHomeInfo>(id ? `home-info:${kind}:${id}` : null, () => getCrewHomeInfo(kind, id), {
    errorText: extractErrorMessage,
  });
  if (error) return [];
  if (!data) return undefined;
  return (data.available && data.matchedAddress ? data.equipment || [] : []).map((item) => ({ id: item.id, name: item.name }));
}

function DraftFields({
  draft,
  onChange,
  equipment = [],
  disabled,
  showErrors,
}: {
  draft: EntryDraft;
  onChange: (draft: EntryDraft) => void;
  equipment?: HomeEquipmentOption[];
  disabled?: boolean;
  showErrors: boolean;
}) {
  const set = (patch: Partial<EntryDraft>) => onChange({ ...draft, ...patch });
  const errors = showErrors ? draftErrors(draft) : {};
  const id = (name: string) => `${draft.key}-${name}`;
  const reminder = draft.variant === "reminder";
  const known = !draft.equipmentId || equipment.some((item) => item.id === draft.equipmentId);
  const choice = known ? draft.equipmentId : TYPED;

  const title = (
    <Field data-invalid={errors.title ? true : undefined}>
      <FieldLabel htmlFor={id("title")}>{reminder ? "What to do" : "Name (optional)"}</FieldLabel>
      <Input
        id={id("title")}
        value={draft.title}
        maxLength={160}
        placeholder={reminder ? "e.g. Replace the filter" : VARIANT_LABEL[draft.variant]}
        disabled={disabled}
        onChange={(event) => set({ title: event.target.value })}
      />
      {errors.title ? <FieldError>{errors.title}</FieldError> : null}
    </Field>
  );

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {reminder ? (
        <>
          {title}
          <Field data-invalid={errors.dueAt ? true : undefined}>
            <FieldLabel htmlFor={id("due")}>When</FieldLabel>
            <Input id={id("due")} type="date" value={draft.dueAt} disabled={disabled} onChange={(event) => set({ dueAt: event.target.value })} />
            {errors.dueAt ? <FieldError>{errors.dueAt}</FieldError> : null}
          </Field>
        </>
      ) : (
        <>
          <Field>
            <FieldLabel htmlFor={id("start")}>Starts</FieldLabel>
            <Input id={id("start")} type="date" value={draft.startsAt} disabled={disabled} onChange={(event) => set({ startsAt: event.target.value })} />
          </Field>
          <Field data-invalid={errors.endsAt ? true : undefined}>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor={id("end")}>Ends</FieldLabel>
              <label className="flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground">
                <Checkbox checked={draft.noEnd} disabled={disabled} onCheckedChange={(checked) => set({ noEnd: checked === true })} />
                No end date
              </label>
            </div>
            <Input
              id={id("end")}
              type="date"
              value={draft.noEnd ? "" : draft.endsAt}
              disabled={disabled || draft.noEnd}
              onChange={(event) => set({ endsAt: event.target.value })}
            />
            {errors.endsAt ? <FieldError>{errors.endsAt}</FieldError> : null}
          </Field>
        </>
      )}
      {equipment.length ? (
        <Field>
          <FieldLabel htmlFor={id("equipment")}>Equipment (optional)</FieldLabel>
          <OptionSelect
            id={id("equipment")}
            aria-label="Equipment"
            value={choice}
            disabled={disabled}
            options={[
              { value: "", label: "Not linked" },
              ...equipment.map((item) => ({ value: item.id, label: item.name })),
              { value: TYPED, label: "Something else" },
            ]}
            onValueChange={(next) => set({ equipmentId: next, equipmentName: equipment.find((item) => item.id === next)?.name || "" })}
          />
        </Field>
      ) : null}
      {!equipment.length || choice === TYPED ? (
        <Field>
          <FieldLabel htmlFor={id("equipment-name")}>{equipment.length ? "Equipment name" : "Equipment (optional)"}</FieldLabel>
          <Input
            id={id("equipment-name")}
            value={draft.equipmentName}
            maxLength={120}
            placeholder="e.g. Water heater"
            disabled={disabled}
            onChange={(event) => set({ equipmentName: event.target.value })}
          />
        </Field>
      ) : null}
      {reminder ? null : title}
      <Field>
        <FieldLabel htmlFor={id("notes")}>Notes (optional)</FieldLabel>
        <Input
          id={id("notes")}
          value={draft.notes}
          maxLength={1000}
          placeholder={reminder ? "e.g. Size 16×25×1" : "e.g. What isn't covered"}
          disabled={disabled}
          onChange={(event) => set({ notes: event.target.value })}
        />
      </Field>
    </div>
  );
}

/** Add, change and remove warranties and reminders before they are saved or sent to the office. */
export function HomeEntryDraftsEditor({
  drafts,
  onChange,
  work,
  disabled,
  showErrors = false,
  single = false,
}: {
  drafts: EntryDraft[];
  onChange: (drafts: EntryDraft[]) => void;
  work: HomeEntryWork;
  disabled?: boolean;
  showErrors?: boolean;
  /** Just the fields of the one draft given (its own window). */
  single?: boolean;
}) {
  const equipment = useWorkEquipment(work);
  const fields = (draft: EntryDraft) => (
    <DraftFields
      key={draft.key}
      draft={draft}
      equipment={equipment}
      disabled={disabled}
      showErrors={showErrors}
      onChange={(next) => onChange(drafts.map((row) => (row.key === draft.key ? next : row)))}
    />
  );
  if (single) return <>{drafts.map(fields)}</>;
  return (
    <div className="grid gap-3">
      {drafts.map((draft) => (
        <div key={draft.key} role="group" aria-label={VARIANT_LABEL[draft.variant]} className="rounded-md border border-input p-3">
          <div className="mb-2 flex items-center gap-2">
            <VariantIcon variant={draft.variant} />
            <span className="text-sm font-semibold">{VARIANT_LABEL[draft.variant]}</span>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="ml-auto size-7 text-muted-foreground hover:text-destructive"
              aria-label={`Remove ${VARIANT_LABEL[draft.variant].toLowerCase()}`}
              disabled={disabled}
              onClick={() => onChange(drafts.filter((row) => row.key !== draft.key))}
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
          {fields(draft)}
        </div>
      ))}
      {drafts.length < MAX_DRAFTS ? (
        <AddEntryButtons disabled={disabled} onAdd={(variant) => onChange([...drafts, newDraft(variant)])} />
      ) : null}
    </div>
  );
}

export function AddEntryButtons({ onAdd, disabled }: { onAdd: (variant: EntryVariant) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {(["labor", "product", "reminder"] as const).map((variant) => (
        <Button key={variant} type="button" size="sm" variant="outline" className="h-8" disabled={disabled} onClick={() => onAdd(variant)}>
          <Plus className="size-3.5" /> {VARIANT_LABEL[variant]}
        </Button>
      ))}
    </div>
  );
}

/** Only the approving Pro can make this decision. Unchecked with no labor entry means decide later. */
export function ProCompletionEntries({ noLabor, onNoLabor, ...props }: {
  noLabor: boolean;
  onNoLabor: (value: boolean) => void;
  work: HomeEntryWork;
  drafts: EntryDraft[];
  onChange: (drafts: EntryDraft[]) => void;
  disabled?: boolean;
  showErrors?: boolean;
}) {
  return (
    <>
      <HomeEntryDraftsEditor {...props} onChange={(next) => {
        if (next.some((draft) => draft.variant === "labor")) onNoLabor(false);
        props.onChange(next);
      }} />
      {!props.drafts.some((draft) => draft.variant === "labor") ? (
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={noLabor} disabled={props.disabled} onCheckedChange={(checked) => onNoLabor(checked === true)} /> No labor warranty applies</label>
      ) : null}
    </>
  );
}

export function VariantIcon({ variant, className }: { variant: EntryVariant; className?: string }) {
  const Icon = variant === "reminder" ? BellRing : ShieldCheck;
  return <Icon className={cn("size-4 shrink-0 text-primary", className)} aria-hidden />;
}

/** "Dec 17, 2026 – Dec 17, 2027", "Until …", "No end date", or a reminder's date. */
export function entryDates(entry: HomeEntryInput) {
  if (entry.kind === "reminder") return entry.dueAt ? formatShortDate(entry.dueAt) : "—";
  if (!entry.endsAt) return entry.startsAt ? `From ${formatShortDate(entry.startsAt)}, no end date` : "No end date";
  return entry.startsAt ? `${formatShortDate(entry.startsAt)} – ${formatShortDate(entry.endsAt)}` : `Until ${formatShortDate(entry.endsAt)}`;
}

/** Read-only: what the crew suggested with a completion. */
export function SuggestedEntriesList({ entries, title }: { entries?: HomeEntryInput[]; title: string }) {
  if (!entries?.length) return null;
  return (
    <div className="rounded-md border border-input px-3 py-2">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <ul className="mt-1 grid gap-1">
        {entries.map((entry, index) => (
          <li key={index} className="flex items-start gap-2 text-sm">
            <VariantIcon variant={variantOf(entry)} className="mt-0.5" />
            <span className="min-w-0 break-words">
              <span className="font-medium">{entry.title}</span>
              <span className="text-muted-foreground">
                {" · "}
                {[entry.equipmentName, entryDates(entry), entry.notes].filter(Boolean).join(" · ")}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
