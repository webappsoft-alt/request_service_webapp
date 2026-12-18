"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import {
  assignmentChoices,
  equipmentTasks,
  inProperty,
  inputDay,
  knownProperty,
  linkedEquipmentName,
  propertyName,
  reversedPeriod,
  type EquipmentLink,
  type HomeAssignment,
} from "@/components/account/customer-home-records";
import { extractErrorMessage } from "@/components/api/extractErrorMessage";
import { extractUploadedUrl, uploadFile } from "@/components/api/uploadFile";
import { AddressFields } from "@/components/shared/address-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { getEquipmentCatalog } from "@/lib/api/customer-portal";
import { useCachedResource } from "@/lib/client-cache";
import type {
  CustomerHome,
  HomeEquipment,
  HomeProperty,
  HomeWarranty,
  HouseholdAccess,
  HouseholdMember,
  MaintenanceReminder,
  WarrantyCoverage,
} from "@/lib/api/customer-portal";

/* ───────────── shared bits ───────────── */

export const PROPERTY_TYPES = [
  { value: "house", label: "House" },
  { value: "townhome", label: "Townhome" },
  { value: "condo", label: "Condo" },
  { value: "apartment", label: "Apartment" },
  { value: "mobile", label: "Mobile home" },
  { value: "other", label: "Other" },
];
export const ACCESS_LEVELS: { value: HouseholdAccess; label: string }[] = [
  { value: "full", label: "Full access" },
  { value: "book_pay", label: "Can book and pay" },
  { value: "book_only", label: "Can book visits" },
  { value: "contact_only", label: "Contact only" },
];
export const COVERAGE: { value: WarrantyCoverage; label: string }[] = [
  { value: "labor", label: "Labor" },
  { value: "parts", label: "Product / equipment" },
  { value: "home", label: "Home warranty" },
  { value: "other", label: "Other" },
  // Older choices: still shown on saved warranties, not offered for new ones.
  { value: "parts_labor", label: "Parts & labor" },
  { value: "manufacturer", label: "Manufacturer" },
];
const OLD_COVERAGE = ["parts_labor", "manufacturer"];
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const labelOf = (list: { value: string; label: string }[], value?: string | null) =>
  list.find((item) => item.value === value)?.label || "";

function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`grid gap-1.5 text-sm ${className || ""}`}>
      <span className="font-medium text-foreground">{label}</span>
      {children}
    </label>
  );
}

/** Number input value ↔ number | null. */
const num = (value: string) => (value.trim() === "" ? null : Number(value));
const numText = (value?: number | null) => (value == null ? "" : String(value));
function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  saving,
  onSave,
  saveLabel = "Save",
  saveDisabled = false,
  extraAction,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  saving: boolean;
  onSave: () => void;
  saveLabel?: string;
  saveDisabled?: boolean;
  extraAction?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => (saving ? null : onOpenChange(next))}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!saving && !saveDisabled) onSave();
          }}
        >
          {children}
          <DialogFooter className="gap-2">
            {extraAction}
            <Button type="button" variant="outline" disabled={saving} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || saveDisabled}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              {saveLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * One photo, same drop-zone look as the portal attachment uploaders (dashed box, primary icon,
 * "Drop … or browse", drag & drop). Uploads through the existing scanned image endpoint and keeps
 * only the returned URL; removing the photo here only clears it from the record.
 */
export function PhotoField({ label, url, onChange }: { label: string; url: string; onChange: (url: string) => void }) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);

  async function pick(file?: File | null) {
    if (!file || busy) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file (JPG, PNG, WebP or GIF).");
      return;
    }
    setBusy(true);
    try {
      // Home / equipment photos are private: signed link, shared only through the records that show it.
      const response = await uploadFile(file, {}, { visibility: "private" });
      const next = extractUploadedUrl(response.data);
      if (!next) throw new Error("The upload didn't return a link. Try again.");
      onChange(next);
    } catch (err) {
      toast.error(extractErrorMessage(err) || (err as { message?: string })?.message || "Upload failed");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const fileInput = (
    <input
      ref={inputRef}
      id={inputId}
      type="file"
      accept="image/jpeg,image/png,image/webp,image/gif"
      className="sr-only"
      disabled={busy}
      onChange={(event) => void pick(event.target.files?.[0])}
    />
  );

  return (
    <div className="grid gap-1.5 text-sm">
      <span className="font-medium text-foreground">{label}</span>
      {url ? (
        <div className="overflow-hidden rounded-md border border-border-soft">
          <div className="relative aspect-video w-full bg-secondary/40">
            <Image src={url} alt="" fill unoptimized sizes="(max-width: 640px) 100vw, 480px" className="object-cover" />
            {busy ? (
              <span className="absolute inset-0 flex items-center justify-center bg-background/60">
                <Loader2 className="size-6 animate-spin text-primary" aria-hidden />
              </span>
            ) : null}
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-border-soft bg-secondary/40 px-3 py-2">
            {fileInput}
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => inputRef.current?.click()}>
              <Upload className="size-3.5" /> Replace
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => onChange("")}>
              <X className="size-3.5" /> Remove
            </Button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-6 py-8 text-center transition-colors",
            over ? "border-primary bg-secondary" : "border-border-soft bg-secondary/40 hover:bg-secondary",
            busy && "pointer-events-none opacity-60",
          )}
          onDragEnter={(event) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            void pick(event.dataTransfer.files?.[0]);
          }}
        >
          {busy ? <Loader2 className="size-6 animate-spin text-primary" aria-hidden /> : <ImagePlus className="size-6 text-primary" aria-hidden />}
          <span className="text-sm font-medium text-foreground">{busy ? "Uploading photo…" : "Drop a photo here or browse"}</span>
          <span className="text-xs text-muted-foreground">JPG, PNG, WebP or GIF up to 25 MB</span>
          {fileInput}
        </label>
      )}
    </div>
  );
}

type DialogProps<T> = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: T;
  saving: boolean;
  onSave: (value: T) => void;
};

export function AssignPropertyDialog({ assignment, home, saving, onClose }: {
  assignment: HomeAssignment; home: CustomerHome; saving: boolean; onClose: () => void;
}) {
  const { properties, note } = assignmentChoices(home, assignment.subject);
  const [picked, setPicked] = useState("");
  const id = picked || (properties.length === 1 ? properties[0]._id : "") || "";
  const eligible = Boolean(id && properties.some((property) => property._id === id));
  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title="Assign a property"
      description={`Choose the home for “${assignment.name}”.`} saving={saving} saveLabel="Assign"
      saveDisabled={!eligible} onSave={() => void assignment.save(id).then((done) => done && onClose())}>
      {properties.length ? (
        <Field label="Property">
          <OptionSelect aria-label="Property" value={eligible ? id : ""} placeholder="Choose a property"
            options={properties.map((property) => ({ value: property._id!, label: propertyName(property) }))} onValueChange={setPicked} />
        </Field>
      ) : null}
      {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
    </FormDialog>
  );
}

/* ───────────── property + technician notes ───────────── */

export function PropertyDialog({ open, onOpenChange, initial, saving, onSave, mode }: DialogProps<HomeProperty> & { mode: "details" | "notes" }) {
  const [value, setValue] = useState<HomeProperty>(initial);
  const set = (patch: Partial<HomeProperty>) => setValue((current) => ({ ...current, ...patch }));
  const notes = value.techNotes || {};
  const setNote = (key: keyof NonNullable<HomeProperty["techNotes"]>, text: string) =>
    set({ techNotes: { ...notes, [key]: text } });
  // Same address block as sign-up / booking: Google suggestions + US state dropdown. Also in the
  // technician notes, because the map on that card is found from this address.
  const addressFields = (idPrefix: string, addressLabel: string) => (
    <AddressFields
      idPrefix={idPrefix}
      addressLabel={addressLabel}
      addressPlaceholder="Start typing your address"
      autoLocate
      value={{ address: value.address || "", city: value.city || "", state: value.state || "", zip: value.zip || "", lat: value.lat ?? null, lng: value.lng ?? null }}
      onChange={(next) => {
        // New coordinates = picked from Google (or current location): keep them for the map pin.
        // Typing by hand changes the text only, so the old pin is dropped and the map looks it up.
        const picked = next.lat != null && next.lng != null && (next.lat !== value.lat || next.lng !== value.lng);
        const typed = ["address", "city", "state", "zip"].some(
          (key) => (next[key as "address"] || "") !== (value[key as "address"] || ""),
        );
        set({
          address: next.address,
          city: next.city,
          state: next.state,
          zip: next.zip,
          lat: picked ? next.lat : typed ? null : (value.lat ?? null),
          lng: picked ? next.lng : typed ? null : (value.lng ?? null),
        });
      }}
    />
  );

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      saving={saving}
      onSave={() => onSave(value)}
      title={mode === "details" ? (initial._id ? "Edit home details" : "Add a property") : "Notes for your technician"}
      description={
        mode === "details"
          ? "Your pro and the crew on your jobs can see this (read only). You can turn sharing off in My home."
          : "Shown to your pro and the assigned crew on your jobs. The gate code shows only while a job at this address is open."
      }
    >
      {mode === "details" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name">
              <Input value={value.label || ""} maxLength={80} placeholder="e.g. Main home, Lake house" onChange={(e) => set({ label: e.target.value })} />
            </Field>
            <Field label="Type">
              <OptionSelect
                aria-label="Property type"
                value={value.propertyType || ""}
                placeholder="Choose"
                options={PROPERTY_TYPES}
                onValueChange={(next) => set({ propertyType: next as HomeProperty["propertyType"] })}
              />
            </Field>
          </div>
          {addressFields("my-home-property", "Street address")}
          <Field label="Unit / apt (optional)">
            <Input value={value.unit || ""} maxLength={40} placeholder="e.g. Apt 4B" onChange={(e) => set({ unit: e.target.value })} />
          </Field>
          <PhotoField label="Photo of the home (optional)" url={value.photoUrl || ""} onChange={(photoUrl) => set({ photoUrl })} />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Field label="Sq ft">
              <Input type="number" min={0} placeholder="e.g. 1800" value={numText(value.squareFeet)} onChange={(e) => set({ squareFeet: num(e.target.value) })} />
            </Field>
            <Field label="Beds">
              <Input type="number" min={0} placeholder="e.g. 3" value={numText(value.bedrooms)} onChange={(e) => set({ bedrooms: num(e.target.value) })} />
            </Field>
            <Field label="Baths">
              <Input type="number" min={0} step="0.5" placeholder="e.g. 2" value={numText(value.bathrooms)} onChange={(e) => set({ bathrooms: num(e.target.value) })} />
            </Field>
            <Field label="Year built">
              <Input type="number" min={1700} max={2100} placeholder="e.g. 1998" value={numText(value.yearBuilt)} onChange={(e) => set({ yearBuilt: num(e.target.value) })} />
            </Field>
          </div>
        </>
      ) : (
        <>
          {addressFields("my-home-notes", "Home address (shown on the map)")}
          <Field label="Access">
            <Input value={notes.access || ""} maxLength={500} placeholder="Side gate, front door…" onChange={(e) => setNote("access", e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Gate / door code">
              <Input value={notes.gateCode || ""} maxLength={60} autoComplete="off" placeholder="e.g. #1234" onChange={(e) => setNote("gateCode", e.target.value)} />
            </Field>
            <Field label="Filter size">
              <Input value={notes.filterSize || ""} maxLength={80} placeholder="16×25×1" onChange={(e) => setNote("filterSize", e.target.value)} />
            </Field>
          </div>
          <Field label="Parking">
            <Input value={notes.parking || ""} maxLength={300} placeholder="e.g. Park in the driveway, not on the street" onChange={(e) => setNote("parking", e.target.value)} />
          </Field>
          <Field label="Pets">
            <Input value={notes.pets || ""} maxLength={300} placeholder="e.g. Friendly dog, kept in the backyard" onChange={(e) => setNote("pets", e.target.value)} />
          </Field>
          <Field label="Shut-offs (water, gas, power)">
            <Input value={notes.shutOffs || ""} maxLength={500} placeholder="e.g. Water shut-off in the garage, panel in the hallway" onChange={(e) => setNote("shutOffs", e.target.value)} />
          </Field>
          <Field label="Anything else">
            <Textarea rows={3} value={notes.other || ""} maxLength={1000} placeholder="Anything a technician should know before arriving" onChange={(e) => setNote("other", e.target.value)} />
          </Field>
        </>
      )}
    </FormDialog>
  );
}

/* ───────────── equipment ───────────── */

type PickerOption = { value: string; label: string };
const OTHER: PickerOption = { value: "other", label: "Other" };

/** The saved choice stays in the list even when the admin has turned it off since. */
const withSaved = (options: PickerOption[], value?: string, label?: string) =>
  !value || options.some((option) => option.value === value) ? options : [{ value, label: label || value }, ...options];

export function EquipmentDialog({ open, onOpenChange, initial, saving, onSave }: DialogProps<HomeEquipment>) {
  const [value, setValue] = useState<HomeEquipment>(initial);
  const set = (patch: Partial<HomeEquipment>) => setValue((current) => ({ ...current, ...patch }));
  const { data: catalog, error, refresh } = useCachedResource("equipment-catalog", getEquipmentCatalog, { staleMs: 0, errorText: extractErrorMessage });
  const [checking, setChecking] = useState(false);

  const category = value.category || "";
  const savedCategory = Boolean(initial._id && value.category === initial.category);
  const items = catalog?.categories.find((row) => row.key === category)?.items || [];
  const picked = items.find((row) => row.key === value.catalogItem);
  const showItems = items.length > 0 || Boolean(value.catalogItem);
  const categoryOptions = catalog ? catalog.categories.map((row) => ({ value: row.key, label: row.name })) : error ? [OTHER] : [];
  const savedItem = savedCategory ? initial.catalogItem : undefined;
  const itemKey = value.catalogItem ?? (savedCategory && !initial.catalogItem ? "" : undefined);

  /** A name or expected life the customer typed is kept; one filled in from the item goes with it. */
  const keepTyped = () => ({
    name: value.name === picked?.name ? "" : value.name,
    expectedLifeYears: value.expectedLifeYears === picked?.expectedLifeYears ? null : value.expectedLifeYears,
  });
  function pickItem(key: string) {
    if (key === itemKey) return;
    const next = items.find((row) => row.key === key);
    if (!next && key !== OTHER.value) return; // A retired choice is display-only.
    const typed = keepTyped();
    set({
      catalogItem: next?.key || "",
      name: typed.name || next?.name || "",
      expectedLifeYears: typed.expectedLifeYears ?? next?.expectedLifeYears ?? null,
    });
  }
  async function save() {
    if (!category && !savedCategory) return toast.error("Choose a category.");
    if (showItems && itemKey === undefined) return toast.error("Choose an item, or Other.");
    if (savedCategory && value.catalogItem === initial.catalogItem) return onSave(value);
    if (category && category !== OTHER.value) {
      // The admin may have retired this choice while this dialog was open. Refresh the options
      // so the customer can choose again; the API makes the final check at write time.
      setChecking(true);
      const current = await refresh();
      setChecking(false);
      const currentCategory = current?.categories.find((item) => item.key === category);
      if ((!currentCategory && !savedCategory) || (value.catalogItem && !currentCategory?.items.some((item) => item.key === value.catalogItem))) {
        return toast.error("That catalog selection is no longer available. Choose a current item or Other.");
      }
      if (currentCategory?.items.length && itemKey === undefined) return toast.error("Choose an item, or Other.");
    }
    onSave({ ...value, catalogItem: value.catalogItem || "" });
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      saving={saving || checking}
      onSave={() => void save()}
      title={initial._id ? "Edit equipment" : "Add equipment"}
      description="Life used shows only when you enter the install year and the expected life."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category">
          <OptionSelect
            aria-label="Category"
            value={category}
            placeholder={categoryOptions.length ? "Choose a category" : "Loading…"}
            options={withSaved(categoryOptions, savedCategory ? initial.category : undefined, initial.categoryName)}
            onValueChange={(next) => {
              if (next !== category) set({ ...keepTyped(), category: next, catalogItem: undefined });
            }}
          />
        </Field>
        {showItems ? (
          <Field label="Item">
            <OptionSelect
              aria-label="Item"
              value={itemKey === undefined ? "" : itemKey || OTHER.value}
              placeholder="Choose an item"
              options={withSaved([...items.map((row) => ({ value: row.key, label: row.name })), OTHER], value.catalogItem === savedItem ? savedItem : undefined, initial.name)}
              onValueChange={pickItem}
            />
          </Field>
        ) : null}
        <Field label="Name" className="sm:col-span-2">
          <Input required value={value.name} maxLength={120} placeholder="e.g. Upstairs water heater, 50 gal" onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Brand">
          <Input value={value.brand || ""} maxLength={80} placeholder="e.g. Rheem" onChange={(e) => set({ brand: e.target.value })} />
        </Field>
        <Field label="Model">
          <Input value={value.model || ""} maxLength={80} placeholder="Model number on the label" onChange={(e) => set({ model: e.target.value })} />
        </Field>
        <Field label="Year installed">
          <Input type="number" min={1900} max={2100} placeholder="e.g. 2018" value={numText(value.installedYear)} onChange={(e) => set({ installedYear: num(e.target.value) })} />
        </Field>
        <Field label="Expected life (years)">
          <Input type="number" min={1} max={100} placeholder="e.g. 12" value={numText(value.expectedLifeYears)} onChange={(e) => set({ expectedLifeYears: num(e.target.value) })} />
        </Field>
        <Field label="Warranty until (general)">
          <Input type="date" value={inputDay(value.warrantyUntil)} onChange={(e) => set({ warrantyUntil: e.target.value || null })} />
        </Field>
      </div>
      <PhotoField label="Photo of the unit or its label (optional)" url={value.photoUrl || ""} onChange={(photoUrl) => set({ photoUrl })} />
      <Field label="Notes">
        <Textarea rows={2} value={value.notes || ""} maxLength={1000} placeholder="Serial number, last service, anything to remember" onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </FormDialog>
  );
}

/* ───────────── household ───────────── */

export function MemberDialog({ open, onOpenChange, initial, saving, onSave }: DialogProps<HouseholdMember>) {
  const [value, setValue] = useState<HouseholdMember>(initial);
  const set = (patch: Partial<HouseholdMember>) => setValue((current) => ({ ...current, ...patch }));
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      saving={saving}
      onSave={() => onSave(value)}
      title={initial._id ? "Edit person" : "Add a person at this home"}
      description="Who else may be at the home when a pro visits. This does not give them a login or send them anything."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name">
          <Input required value={value.name} maxLength={120} placeholder="Full name" onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Relationship">
          <Input value={value.relationship || ""} maxLength={60} placeholder="Spouse, tenant…" onChange={(e) => set({ relationship: e.target.value })} />
        </Field>
        <Field label="Email">
          <Input type="email" value={value.email || ""} maxLength={200} placeholder="name@example.com" onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <Field label="Phone">
          <Input type="tel" value={value.phone || ""} maxLength={30} placeholder="Mobile number" onChange={(e) => set({ phone: e.target.value })} />
        </Field>
      </div>
      <Field label="What they can do">
        <OptionSelect
          aria-label="Access"
          value={value.access || "contact_only"}
          options={ACCESS_LEVELS}
          onValueChange={(next) => set({ access: next as HouseholdAccess })}
        />
      </Field>
    </FormDialog>
  );
}

/* ───────────── maintenance reminder ───────────── */

function EquipmentField({ equipment, initial, value, onChange }: {
  equipment: HomeEquipment[]; initial: EquipmentLink & { _id?: string }; value: EquipmentLink; onChange: (id: string | null) => void;
}) {
  const savedId = initial._id && value.equipmentId && value.equipmentId === initial.equipmentId ? value.equipmentId : undefined;
  const options = equipment.filter((item) => item._id).map((item) => ({ value: item._id!, label: item.name }));
  return (
    <Field label="Equipment (optional)">
      <OptionSelect aria-label="Equipment" value={value.equipmentId || ""} onValueChange={(id) => onChange(id || null)}
        options={withSaved([{ value: "", label: "Not linked" }, ...options], savedId, linkedEquipmentName(equipment, initial))} />
      {!value.equipmentId && initial.equipmentName && !initial.equipmentId ? (
        <span className="text-xs text-muted-foreground">Saved equipment: {initial.equipmentName}</span>
      ) : null}
    </Field>
  );
}

export function ReminderDialog({ open, onOpenChange, initial, saving, onSave, equipment, onRemove }:
  DialogProps<MaintenanceReminder> & { equipment: HomeEquipment[]; onRemove?: () => void }) {
  const [value, setValue] = useState<MaintenanceReminder>(initial);
  const set = (patch: Partial<MaintenanceReminder>) => setValue((current) => ({ ...current, ...patch }));
  const asset = equipment.find((item) => item._id && item._id === value.equipmentId);
  const { data: catalog, refresh } = useCachedResource("equipment-catalog", getEquipmentCatalog, { staleMs: 0, errorText: extractErrorMessage });
  const [checking, setChecking] = useState(false);
  const tasks = equipmentTasks(catalog, asset);
  const savedTask = initial._id && value.equipmentId === initial.equipmentId && value.taskKey === initial.taskKey ? initial.taskKey : undefined;

  async function save() {
    if (value.equipmentId && !asset && (!initial._id || value.equipmentId !== initial.equipmentId)) return toast.error("Choose equipment listed at this property.");
    if (value.taskKey && !savedTask) {
      setChecking(true);
      const current = await refresh();
      setChecking(false);
      if (!equipmentTasks(current, asset).some((task) => task.key === value.taskKey)) {
        return toast.error("That maintenance task is no longer available. Choose a current task or Custom title.");
      }
    }
    onSave(value);
  }
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      saving={saving || checking}
      onSave={() => void save()}
      title={initial._id ? "Edit reminder" : "Add a maintenance reminder"}
      description="Shows on your maintenance year. We remind you every year on the 1st of that month."
      extraAction={onRemove ? <Button type="button" variant="ghost" className="mr-auto text-destructive" disabled={saving || checking} onClick={onRemove}>Remove reminder</Button> : null}
    >
      <EquipmentField initial={initial} value={value} equipment={equipment} onChange={(equipmentId) => {
        if (equipmentId !== value.equipmentId) set({
          equipmentId, taskKey: "", title: tasks.some((task) => task.key === value.taskKey && task.name === value.title) ? "" : value.title,
        });
      }} />
      {value.equipmentId || value.taskKey ? (
        <Field label="Maintenance task">
          <OptionSelect aria-label="Maintenance task" value={value.taskKey || ""}
            options={withSaved([...tasks.map((task) => ({ value: task.key, label: task.name })), { value: "", label: "Custom title" }], savedTask, `${initial.title} (saved task)`)}
            onValueChange={(key) => {
              const task = tasks.find((item) => item.key === key);
              if (!key || task) set({ taskKey: key, title: task?.name || value.title });
            }} />
        </Field>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
        <Field label="Reminder title">
          <Input required value={value.title} maxLength={120} placeholder="Replace HVAC filter" onChange={(e) => set({ title: e.target.value })} />
        </Field>
        <Field label="Month">
          <OptionSelect
            aria-label="Month"
            value={String(value.month)}
            options={MONTHS.map((label, index) => ({ value: String(index + 1), label }))}
            onValueChange={(next) => set({ month: Number(next) || 1 })}
          />
        </Field>
      </div>
      <Field label="Notes">
        <Textarea rows={2} value={value.notes || ""} maxLength={500} placeholder="e.g. Filter size 16×25×1, bought at the hardware store" onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </FormDialog>
  );
}

/* ───────────── warranty ───────────── */

export function WarrantyDialog({
  open,
  onOpenChange,
  initial,
  saving,
  onSave,
  home,
  chooseProperty = false,
}: DialogProps<HomeWarranty> & { home: CustomerHome; chooseProperty?: boolean }) {
  const [value, setValue] = useState<HomeWarranty>(initial);
  const set = (patch: Partial<HomeWarranty>) => setValue((current) => ({ ...current, ...patch }));
  const propertyId = knownProperty(home.properties, value.propertyId);
  const equipment = home.equipment.filter((item) => inProperty(home, item, propertyId));
  const reversed = reversedPeriod(value.startsAt, value.endsAt);
  function save() {
    if (!value.coverage && !initial._id) return toast.error("Choose what it covers.");
    if (reversed) return toast.error("The end date cannot be before the start date.");
    if (value.equipmentId && (!initial._id || value.equipmentId !== initial.equipmentId) && !equipment.some((item) => item._id === value.equipmentId)) {
      return toast.error("Choose equipment listed at this property.");
    }
    onSave(value);
  }
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      saving={saving}
      onSave={save}
      title={initial._id ? "Edit warranty" : "Add a warranty"}
      description="Labor covers the work, product covers the equipment or parts. If you have both, add two, because they often end on different dates."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {chooseProperty && home.properties.length ? (
          <Field label="Property" className="sm:col-span-2">
            <OptionSelect aria-label="Property" value={propertyId || ""} options={[
              { value: "", label: "Unassigned" }, ...home.properties.filter((item) => item._id).map((item) => ({ value: item._id!, label: propertyName(item) })),
            ]} onValueChange={(id) => { if (id !== (propertyId || "")) set({ propertyId: id || null, equipmentId: null }); }} />
          </Field>
        ) : null}
        <Field label="Name" className="sm:col-span-2">
          <Input required value={value.title} maxLength={160} placeholder="e.g. Furnace install, labor" onChange={(e) => set({ title: e.target.value })} />
        </Field>
        <Field label="Covers">
          <OptionSelect
            aria-label="Covers"
            value={value.coverage || ""}
            placeholder="Choose"
            options={COVERAGE.filter((option) => !OLD_COVERAGE.includes(option.value) || option.value === initial.coverage)}
            onValueChange={(next) => set({ coverage: next as WarrantyCoverage })}
          />
        </Field>
        <Field label="From (company or pro)">
          <Input value={value.providerName || ""} maxLength={160} placeholder="e.g. the installer or manufacturer" onChange={(e) => set({ providerName: e.target.value })} />
        </Field>
        <Field label="Starts">
          <Input type="date" value={inputDay(value.startsAt)} onChange={(e) => set({ startsAt: e.target.value || null })} />
        </Field>
        <Field label="Ends">
          <Input type="date" min={inputDay(value.startsAt) || undefined} aria-invalid={reversed || undefined}
            value={inputDay(value.endsAt)} onChange={(e) => set({ endsAt: e.target.value || null })} />
        </Field>
        {reversed ? <p role="alert" className="text-xs text-destructive sm:col-span-2">The end date cannot be before the start date.</p> : null}
        <div className="sm:col-span-2">
          <EquipmentField initial={initial} value={value} equipment={equipment} onChange={(equipmentId) => set({ equipmentId })} />
        </div>
      </div>
      <Field label="Notes">
        <Textarea rows={2} value={value.notes || ""} maxLength={1000} placeholder="Serial number, last service, anything to remember" onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </FormDialog>
  );
}
