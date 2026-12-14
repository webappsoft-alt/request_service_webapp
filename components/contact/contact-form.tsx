"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { submitContactUs } from "@/store/contactUsSlice";
import { selectAuthUser } from "@/store/authSlice";
import { customerPaths } from "@/lib/customer-paths";
import { proPaths } from "@/lib/pro-paths";

const subjects = [
  "General question",
  "Find a professional",
  "Provider support",
  "Billing or pricing",
  "Partnerships",
  "Technical support",
];

type ContactFormProps = {
  /** Called after a successful send (e.g. the portal Support dialog closes and reloads). */
  onSubmitted?: () => void;
};

export function ContactForm({ onSubmitted }: ContactFormProps = {}) {
  const dispatch = useAppDispatch();
  const submitting = useAppSelector((state) => state.contactUs.submitting);
  const authUser = useAppSelector(selectAuthUser);
  const router = useRouter();
  const [formKey, setFormKey] = useState(0);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const firstName = String(data.get("firstName") || "").trim();
    const lastName = String(data.get("lastName") || "").trim();
    const email = String(data.get("email") || "").trim();
    const subject = String(data.get("subject") || "").trim();
    const message = String(data.get("message") || "").trim();

    if (!firstName || !lastName || !email || !subject || !message) {
      toast.error("Please fill in all required fields.");
      return;
    }

    try {
      const result = await dispatch(
        submitContactUs({
          firstName,
          lastName,
          email,
          subject,
          message,
        }),
      ).unwrap();
      // Signed-in Customers and Pros can track the team's reply under Support.
      const supportPath =
        authUser?.role === "customer"
          ? customerPaths.support
          : authUser?.role === "provider"
            ? proPaths.support
            : null;
      if (onSubmitted) {
        // Already inside Support: the list refreshes, no link needed.
        toast.success(result.message);
        onSubmitted();
        return;
      }
      toast.success(
        result.message,
        supportPath
          ? { action: { label: "View in Support", onClick: () => router.push(supportPath) } }
          : undefined,
      );
      setFormKey((key) => key + 1);
    } catch (error) {
      toast.error(
        typeof error === "string"
          ? error
          : "Failed to send your message. Please try again.",
      );
    }
  }

  return (
    <form
      // Remount once the session loads so the name and email prefill appears.
      key={`${formKey}-${authUser?.id || authUser?.email || "guest"}`}
      id={onSubmitted ? undefined : "contact-form"}
      onSubmit={onSubmit}
      className="flex flex-col gap-5"
    >
      <FieldGroup className="gap-5">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="contact-first">First name</FieldLabel>
            <Input
              id="contact-first"
              name="firstName"
              autoComplete="given-name"
              placeholder="Enter your first name"
              defaultValue={authUser?.firstName || ""}
              required
              disabled={submitting}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="contact-last">Last name</FieldLabel>
            <Input
              id="contact-last"
              name="lastName"
              autoComplete="family-name"
              placeholder="Enter your last name"
              defaultValue={authUser?.lastName || ""}
              required
              disabled={submitting}
            />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="contact-email">Email address</FieldLabel>
          <Input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="Enter your email address"
            defaultValue={authUser?.email || ""}
            required
            disabled={submitting}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="contact-subject">Subject</FieldLabel>
          {/* name= keeps the value in FormData (Radix renders a hidden native select). */}
          <Select name="subject" required disabled={submitting}>
            <SelectTrigger id="contact-subject" className="w-full">
              <SelectValue placeholder="Select a topic" />
            </SelectTrigger>
            <SelectContent
              position="popper"
              align="start"
              className="z-[100] w-[var(--radix-select-trigger-width)]"
            >
              {subjects.map((subject) => (
                <SelectItem key={subject} value={subject}>
                  {subject}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="contact-message">Message</FieldLabel>
          <Textarea
            id="contact-message"
            name="message"
            rows={6}
            placeholder="How can we help you?"
            required
            disabled={submitting}
          />
        </Field>
      </FieldGroup>
      <Button type="submit" size="xl" className="w-fit" disabled={submitting}>
        {submitting ? (
          <>
            <Spinner size="sm" label="Sending" />
            Sending…
          </>
        ) : (
          "Send message"
        )}
      </Button>
    </form>
  );
}
