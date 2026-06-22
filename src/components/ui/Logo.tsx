import Link from "next/link";

// Huda wordmark: the Arabic هدى ("guidance") beside the Latin name.
export function Logo({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2 ${className}`}>
      <span
        dir="rtl"
        lang="ar"
        className="font-arabic text-2xl font-bold text-brand-600 leading-none"
      >
        هدى
      </span>
      <span className="text-xl font-extrabold tracking-tight text-ink">Huda</span>
    </Link>
  );
}
