"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

export type SelectOption = { value: string; label: React.ReactNode }

// Radix Select forbids "" as an item value; "All / Any" options use this stand-in instead.
const EMPTY = "__empty__"
const toRadix = (value: string) => (value === "" ? EMPTY : value)
const fromRadix = (value: string) => (value === EMPTY ? "" : value)

type OptionSelectProps = {
  options: SelectOption[]
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  id?: string
  /** Form field name; the value is then included in FormData. */
  name?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  size?: "sm" | "default"
  className?: string
  "aria-label"?: string
}

/** Our styled Select for a plain list of options (replaces NativeSelect in the portals). */
export function OptionSelect({
  options,
  value,
  defaultValue,
  onValueChange,
  id,
  name,
  placeholder,
  required,
  disabled,
  size,
  className,
  "aria-label": ariaLabel,
}: OptionSelectProps) {
  // "" with no "" option = nothing picked: Radix shows the placeholder only for "".
  const hasEmptyOption = options.some((option) => option.value === "")
  const radixValue = (next: string) => (next === "" && !hasEmptyOption ? "" : toRadix(next))
  return (
    <Select
      name={name}
      required={required}
      disabled={disabled}
      value={value === undefined ? undefined : radixValue(value)}
      defaultValue={defaultValue === undefined ? undefined : toRadix(defaultValue)}
      onValueChange={(next) => onValueChange?.(fromRadix(next))}
    >
      <SelectTrigger id={id} size={size} aria-label={ariaLabel} className={cn("w-full", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent
        position="popper"
        align="start"
        className="z-[100] max-h-72 w-[var(--radix-select-trigger-width)]"
      >
        {options.map((option) => (
          <SelectItem key={option.value || EMPTY} value={toRadix(option.value)}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
