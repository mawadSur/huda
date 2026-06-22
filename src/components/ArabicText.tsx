// Renders Arabic script with the Arabic font and RTL direction. Use this
// anywhere Arabic appears so the typeface and direction are consistent.

interface ArabicTextProps {
  children: React.ReactNode;
  size?: "md" | "lg" | "xl" | "2xl" | "3xl";
  className?: string;
}

const SIZES = {
  md: "text-xl",
  lg: "text-3xl",
  xl: "text-4xl",
  "2xl": "text-5xl",
  "3xl": "text-6xl",
} as const;

export function ArabicText({ children, size = "lg", className = "" }: ArabicTextProps) {
  return (
    <span dir="rtl" lang="ar" className={`font-arabic leading-tight ${SIZES[size]} ${className}`}>
      {children}
    </span>
  );
}
