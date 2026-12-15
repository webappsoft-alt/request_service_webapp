import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type LifecycleStep = {
  id: string;
  label: string;
  detail?: string;
  done: boolean;
  current?: boolean;
};

/**
 * Order lifecycle steps joined by a line. All steps share one row when the card is wide enough;
 * below that it is a compact vertical list. It follows the card's width (container query), not the
 * screen's, because the portal sidebar takes part of the screen.
 */
export function OrderLifecycleStepper({ steps, className }: { steps: LifecycleStep[]; className?: string }) {
  // Two steps can match the order + job status at once: highlight only the furthest one.
  const currentIndex = steps.reduce((found, step, index) => (step.current ? index : found), -1);

  return (
    <div className={cn("@container", className)}>
      <ol
        aria-label="Order progress"
        className="flex flex-col @xl:grid @xl:grid-flow-col @xl:auto-cols-fr"
        data-testid="order-lifecycle-stepper"
      >
        {steps.map((step, index) => {
          const isCurrent = index === currentIndex;
          const next = steps[index + 1];
          return (
            <li
              key={step.id}
              aria-current={isCurrent ? "step" : undefined}
              className="relative flex min-w-0 gap-3 pb-5 last:pb-0 @xl:flex-col @xl:items-center @xl:gap-2 @xl:px-1 @xl:pb-0 @xl:text-center"
            >
              {next ? (
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-8 bottom-1 left-[13px] w-0.5 rounded-full",
                    "@xl:top-[13px] @xl:right-[calc(-50%+20px)] @xl:bottom-auto @xl:left-[calc(50%+20px)] @xl:h-0.5 @xl:w-auto",
                    next.done ? "bg-primary" : "bg-input",
                  )}
                />
              ) : null}
              <span
                aria-hidden
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                  step.done
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : isCurrent
                      ? "border-2 border-primary bg-background text-primary"
                      : "border border-input bg-muted text-muted-foreground",
                  isCurrent && "ring-3 ring-primary/20",
                )}
              >
                {step.done ? <Check className="size-3.5 stroke-[2.5]" /> : index + 1}
              </span>
              <div className="min-w-0 pt-1 @xl:w-full @xl:pt-0">
                <p
                  className={cn(
                    "text-xs leading-tight",
                    isCurrent ? "font-semibold" : "font-medium",
                    step.done || isCurrent ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {step.label}
                  <span className="sr-only">{step.done ? " (done)" : isCurrent ? "" : " (upcoming)"}</span>
                </p>
                {step.detail ? (
                  <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{step.detail}</p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
