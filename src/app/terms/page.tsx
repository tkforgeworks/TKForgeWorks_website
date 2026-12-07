import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getContentBySlug,
  markdownToHtml,
  type TermsFrontmatter,
} from "@/lib/content";

// One Terms of Service for every app, game and the website, so each store
// listing can point at the same URL. The text lives in content/pages/terms.md;
// bump effectiveDate there whenever it changes.
export function generateMetadata(): Metadata {
  const fm = getContentBySlug<TermsFrontmatter>("pages", "terms")?.frontmatter;
  return {
    title: fm?.metaTitle ? { absolute: fm.metaTitle } : "Terms of Service",
    description: fm?.metaDescription ?? fm?.description,
  };
}

export default async function TermsPage() {
  const data = getContentBySlug<TermsFrontmatter>("pages", "terms");
  if (!data) notFound();

  const htmlContent = await markdownToHtml(data.content);
  const { frontmatter } = data;

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="font-sans text-3xl font-bold text-purple-primary md:text-4xl">
        {frontmatter.title}
      </h1>
      <p className="mt-2 font-mono text-sm text-text-secondary">
        Effective{" "}
        <time dateTime={frontmatter.effectiveDate}>
          {frontmatter.effectiveDate}
        </time>
      </p>

      <article
        className="prose prose-lg mt-8 max-w-none font-serif text-text-primary"
        dangerouslySetInnerHTML={{ __html: htmlContent }}
      />
    </div>
  );
}
