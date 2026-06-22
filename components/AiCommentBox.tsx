import { cn } from "@/lib/utils";

type Tone = "info" | "warning" | "alert" | "good";

type Props = {
  tone?: Tone;
  title?: string;
  headline?: string;
  children?: React.ReactNode;
};

const TONE_STYLE: Record<Tone, { bg: string; border: string; badge: string; badgeText: string }> = {
  info: { bg: "bg-[var(--blue-soft)]", border: "border-[var(--blue)]/30", badge: "bg-[var(--blue)] text-white", badgeText: "AI 解説" },
  warning: { bg: "bg-[var(--amber-soft)]/60", border: "border-[var(--amber)]/40", badge: "bg-[var(--amber)] text-white", badgeText: "注意" },
  alert: { bg: "bg-[var(--red-soft)]/60", border: "border-[var(--red)]/40", badge: "bg-[var(--red)] text-white", badgeText: "要対応" },
  good: { bg: "bg-[var(--green-soft)]/60", border: "border-[var(--green)]/40", badge: "bg-[var(--green)] text-white", badgeText: "好調" },
};

function renderBold(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <strong key={i} className="text-ink font-bold">{p.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{p}</span>
    ),
  );
}

export function AiCommentBox({ tone = "info", title, headline, children }: Props) {
  const style = TONE_STYLE[tone];
  return (
    <div className={cn("border rounded-lg overflow-hidden bg-paper", style.border)}>
      <div className={cn("flex items-center gap-2 px-4 py-2 border-b", style.bg, style.border)}>
        <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold tracking-wider", style.badge)}>
          {title ?? style.badgeText}
        </span>
      </div>
      <div className="px-5 py-4">
        {headline && <p className="font-bold text-ink leading-relaxed text-[14px]">{renderBold(headline)}</p>}
        {children && <div className={cn(headline && "mt-2.5", "text-[13px] text-ink-soft leading-relaxed")}>{children}</div>}
      </div>
    </div>
  );
}
