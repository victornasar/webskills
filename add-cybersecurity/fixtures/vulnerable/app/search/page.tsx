// add-cybersecurity-fixture: intentionally vulnerable
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  // Request-controlled HTML rendered without sanitization.
  return <div dangerouslySetInnerHTML={{ __html: q }} />;
}
