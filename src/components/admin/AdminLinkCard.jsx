import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

export default function AdminLinkCard({ to, icon: Icon, title, copy, meta }) {
  return (
    <Link
      to={to}
      className="glass glass-hover glass-sheen group relative flex flex-col justify-between overflow-hidden rounded-3xl p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.05] text-primary">
          <Icon className="h-4 w-4" />
        </span>
        <ArrowUpRight className="h-4 w-4 text-white/25 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
      </div>

      <div className="mt-6">
        <h3 className="font-heading text-[15px] font-medium">{title}</h3>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">{copy}</p>
        <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-white/25">{meta}</p>
      </div>
    </Link>
  );
}