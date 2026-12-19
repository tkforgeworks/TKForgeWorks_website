import type { Metadata } from "next";
import RequestForm from "@/components/RequestForm";

// The request form (TKFW-122). Shared by hand with the people who have an
// access code: nothing on the site links here, it is left out of the sitemap,
// and it is noindex. It is deliberately not in robots.txt either, since that
// file would advertise the address.

export const metadata: Metadata = {
  title: "Put in a work order",
  description: "Request form for people with an access code.",
  robots: { index: false, follow: false },
};

export default function RequestsPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="font-sans text-3xl font-bold text-purple-primary md:text-4xl">
        Put in a work order
      </h1>
      <p className="mt-4 font-serif text-lg text-text-primary">
        Got an idea for an app, or something you want changed? Tell me about it
        here and it lands straight in my queue.
      </p>
      <RequestForm />
    </div>
  );
}
