"use client";

import { useEffect, useRef, useState } from "react";
import {
  EXISTING_APP_TYPES,
  REQUEST_DEVICES,
  REQUEST_LIMITS,
  REQUEST_TYPES,
  REQUEST_URGENCIES,
} from "@/lib/request-form";

// The request form (TKFW-122), posted to the Pages Function at /api/requests,
// which checks the access code and files a Jira ticket. The name and access
// code are remembered on the device after a request goes through, so they are
// typed once. Inputs are uncontrolled: whatever was typed stays in place when
// sending fails.

const STORAGE_PREFIX = "request-form.";
const REMEMBERED = ["from", "code"] as const;

function recall(name: string): string {
  try {
    return localStorage.getItem(STORAGE_PREFIX + name) ?? "";
  } catch {
    return "";
  }
}

function remember(name: string, value: string) {
  try {
    localStorage.setItem(STORAGE_PREFIX + name, value);
  } catch {
    // Storage blocked: they type it again next time.
  }
}

const FIELD_ERRORS: Record<string, string> = {
  title: "Give it a name first.",
  what: "Say what you want it to do.",
  from: "Add your name so I know who to ask.",
  code: "Enter your access code.",
};

const MAYBE_SENT =
  "I couldn't confirm that went through, and it may have. Check with me before sending it again. Your answers are still here.";

interface Problem {
  message: string;
  field?: string;
}

/** Turns an unsuccessful answer from /api/requests into words. */
function explain(status: number, error?: string, field?: string): Problem {
  if (error === "code") {
    return { message: "That access code isn't right.", field: "code" };
  }
  if (error === "invalid") {
    return {
      message:
        (field && FIELD_ERRORS[field]) ||
        "One of the answers couldn't be read. Check them and try again.",
      field,
    };
  }
  if (error === "unavailable") {
    return {
      message:
        "The form isn't working right now, so nothing was sent. Let me know, and try again later.",
    };
  }
  if (status === 429) {
    return {
      message: "That was a few tries in a row. Wait a minute and try again.",
    };
  }
  if (error === "refused" || (status >= 400 && status < 500)) {
    return {
      message:
        "That didn't go through and nothing was filed. Your answers are still here, so try again in a bit.",
    };
  }
  return { message: MAYBE_SENT };
}

const labelClass = "block font-sans text-sm font-medium text-purple-dark";
const hintClass = "mt-1 font-serif text-sm text-text-secondary";
// 16px text: iOS Safari zooms the page when a smaller field gets focus.
const inputClass =
  "mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 font-serif text-base text-text-primary outline-none transition-colors focus:border-purple-secondary focus:ring-2 focus:ring-purple-tint aria-invalid:border-error";
const buttonClass =
  "rounded-lg bg-purple-primary px-5 py-3 font-sans text-sm font-medium text-white transition-colors hover:bg-purple-dark disabled:cursor-not-allowed disabled:opacity-50 dark:text-background";

interface FieldProps {
  name: string;
  label: string;
  hint?: string;
  type?: "text" | "date" | "password";
  maxLength?: number;
  autoComplete?: string;
  multiline?: boolean;
  problem: Problem | null;
}

function Field({
  name,
  label,
  hint,
  type = "text",
  maxLength,
  autoComplete,
  multiline = false,
  problem,
}: FieldProps) {
  const id = `request-${name}`;
  const shared = {
    id,
    name,
    maxLength,
    autoComplete,
    "aria-describedby": hint ? `${id}-hint` : undefined,
    "aria-invalid": problem?.field === name || undefined,
    className: inputClass,
  };
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className={hintClass}>
          {hint}
        </p>
      )}
      {multiline ? (
        <textarea {...shared} rows={4} />
      ) : (
        <input {...shared} type={type} />
      )}
    </div>
  );
}

interface ChoicesProps {
  name: string;
  legend: string;
  options: readonly string[];
  initial: string;
  onPick?: (value: string) => void;
}

function Choices({ name, legend, options, initial, onPick }: ChoicesProps) {
  return (
    <fieldset>
      <legend className={labelClass}>{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option} className="relative cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option}
              defaultChecked={option === initial}
              onChange={() => onPick?.(option)}
              className="peer absolute inset-0 cursor-pointer opacity-0"
            />
            <span className="block rounded-full border border-border bg-background px-4 py-2 font-sans text-sm text-text-primary transition-colors peer-checked:border-purple-primary peer-checked:bg-purple-tint peer-checked:font-medium peer-checked:text-purple-dark peer-focus-visible:ring-2 peer-focus-visible:ring-purple-secondary">
              {option}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function RequestForm() {
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLDivElement>(null);
  const [type, setType] = useState<string>(REQUEST_TYPES[0]);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [ticket, setTicket] = useState<string | null>(null);

  // Runs on load and again for each "Send another", which mounts a new form.
  useEffect(() => {
    if (ticket) {
      done.current?.focus();
      return;
    }
    for (const name of REMEMBERED) {
      const input = form.current?.elements.namedItem(name);
      if (input instanceof HTMLInputElement && !input.value) {
        input.value = recall(name);
      }
    }
  }, [ticket]);

  function fail(next: Problem) {
    setProblem(next);
    const input = next.field && form.current?.elements.namedItem(next.field);
    if (input instanceof HTMLElement) input.focus();
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const answers = Object.fromEntries(
      new FormData(event.currentTarget)
    ) as Record<string, string>;

    for (const field of ["title", "what", "from", "code"]) {
      if (!answers[field]?.trim()) {
        fail({ message: FIELD_ERRORS[field], field });
        return;
      }
    }

    setProblem(null);
    setSending(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(answers),
      });
      const body = (await res.json().catch(() => ({}))) as {
        key?: string;
        error?: string;
        field?: string;
      };
      if (res.ok && body.key) {
        for (const name of REMEMBERED) remember(name, answers[name].trim());
        setTicket(body.key);
      } else {
        fail(explain(res.status, body.error, body.field));
      }
    } catch {
      fail({ message: MAYBE_SENT });
    } finally {
      setSending(false);
    }
  }

  function startAnother() {
    setType(REQUEST_TYPES[0]);
    setTicket(null);
  }

  if (ticket) {
    return (
      <div
        ref={done}
        tabIndex={-1}
        role="status"
        className="mt-8 rounded-lg border border-success bg-success-light p-4 font-serif text-success-text outline-none md:p-6"
      >
        <h2 className="font-sans text-xl font-semibold">Got it.</h2>
        <p className="mt-2">
          Your request is in the queue as <strong>{ticket}</strong>.
        </p>
        <button
          type="button"
          onClick={startAnother}
          className={`mt-6 ${buttonClass}`}
        >
          Send another
        </button>
      </div>
    );
  }

  return (
    <form
      ref={form}
      onSubmit={submit}
      noValidate
      className="mt-8 space-y-6 rounded-lg border border-purple-tint bg-background-light p-4 md:p-8"
    >
      <Field
        name="title"
        label="What should we call it?"
        hint="A short name is fine. It can change later."
        maxLength={REQUEST_LIMITS.title}
        autoComplete="off"
        problem={problem}
      />
      <Choices
        name="type"
        legend="What kind of request is it?"
        options={REQUEST_TYPES}
        initial={REQUEST_TYPES[0]}
        onPick={setType}
      />
      {EXISTING_APP_TYPES.includes(type) && (
        <Field
          name="app"
          label="Which app? (optional)"
          maxLength={REQUEST_LIMITS.app}
          autoComplete="off"
          problem={problem}
        />
      )}
      <Field
        name="what"
        label="What do you want it to do?"
        hint="Describe it like you'd explain it out loud. No need to be technical."
        maxLength={REQUEST_LIMITS.text}
        multiline
        problem={problem}
      />
      <Choices
        name="urgency"
        legend="How much does it matter?"
        options={REQUEST_URGENCIES}
        initial={REQUEST_URGENCIES[0]}
      />

      <div className="border-t border-border pt-6">
        <h2 className="font-sans text-xl font-semibold text-purple-primary">
          A bit more detail
        </h2>
        <p className={hintClass}>
          All optional, but the more you fill in, the sooner I can start
          without coming back with questions.
        </p>
      </div>
      <Field
        name="why"
        label="What would it help with?"
        hint="The annoyance it fixes, or what you do today instead."
        maxLength={REQUEST_LIMITS.text}
        multiline
        problem={problem}
      />
      <Choices
        name="device"
        legend="Where would you use it?"
        options={REQUEST_DEVICES}
        initial="No preference"
      />
      <Field
        name="examples"
        label="Seen anything like it?"
        hint="Apps, websites or links that are close to what you have in mind."
        maxLength={REQUEST_LIMITS.text}
        multiline
        problem={problem}
      />
      <Field
        name="neededBy"
        label="Need it by a certain date?"
        type="date"
        problem={problem}
      />
      <Field
        name="notes"
        label="Anything else?"
        maxLength={REQUEST_LIMITS.text}
        multiline
        problem={problem}
      />

      <div className="space-y-6 border-t border-border pt-6">
        <Field
          name="from"
          label="Your name"
          maxLength={REQUEST_LIMITS.from}
          autoComplete="given-name"
          problem={problem}
        />
        <Field
          name="code"
          label="Access code"
          hint="The code I gave you. This device remembers it after your first request."
          type="password"
          maxLength={REQUEST_LIMITS.code}
          autoComplete="off"
          problem={problem}
        />
      </div>

      {problem && (
        <p role="alert" className="font-serif text-sm text-error-text">
          {problem.message}
        </p>
      )}
      <button
        type="submit"
        disabled={sending}
        className={`w-full md:w-auto ${buttonClass}`}
      >
        {sending ? "Sending…" : "Send it to the forge"}
      </button>
    </form>
  );
}
