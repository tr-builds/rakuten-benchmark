export function PageHeader({
  title,
  eyebrow,
  subtitle,
}: {
  title: string;
  eyebrow?: string;
  subtitle?: string;
}) {
  return (
    <header className="px-6 py-6 border-b border-[var(--rule)] bg-paper">
      {eyebrow && <div className="num text-[11px] font-bold text-[var(--orange)] tracking-wider mb-1">{eyebrow}</div>}
      <h1 className="text-[24px] font-bold tracking-tight text-ink leading-tight">{title}</h1>
      {subtitle && <p className="mt-1.5 text-[13px] text-ink-muted leading-relaxed max-w-3xl">{subtitle}</p>}
    </header>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  hint,
  right,
}: {
  eyebrow?: string;
  title: string;
  hint?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-6 mb-4">
      <div className="min-w-0">
        <div className="flex items-baseline gap-3">
          {eyebrow && <span className="num text-[12px] font-bold text-[var(--orange)] tracking-wider">{eyebrow}</span>}
          <h2 className="text-[16px] font-bold text-ink tracking-tight">{title}</h2>
        </div>
        {hint && <p className="mt-1 text-[12px] text-ink-muted leading-relaxed">{hint}</p>}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}
