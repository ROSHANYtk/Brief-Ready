export default function AuroraBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute left-1/2 top-[-22%] h-[620px] w-[980px] -translate-x-1/2 animate-drift rounded-full bg-[radial-gradient(circle_at_center,hsl(var(--primary)/0.26),transparent_66%)] blur-[70px]" />
      <div className="absolute left-[-14%] top-[26%] h-[560px] w-[560px] animate-drift-alt rounded-full bg-[radial-gradient(circle_at_center,rgba(126,84,255,0.22),transparent_66%)] blur-[80px]" />
      <div className="absolute bottom-[-18%] right-[-12%] h-[560px] w-[600px] animate-drift-slow rounded-full bg-[radial-gradient(circle_at_center,rgba(0,186,208,0.18),transparent_66%)] blur-[80px]" />
      <div className="dot-grid absolute inset-0 opacity-[0.35]" />
      <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-black/50 to-transparent" />
    </div>
  );
}
