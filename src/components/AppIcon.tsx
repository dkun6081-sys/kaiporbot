export function AppIcon({ size }: { size: number }) {
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      <img src="/kaiporbot-app-icon-light.png" alt="" width={size} height={size} className="rounded-[6px] dark:hidden" style={{ width: size, height: size }} />
      <img src="/kaiporbot-app-icon-dark.png" alt="" width={size} height={size} className="hidden rounded-[6px] dark:block" style={{ width: size, height: size }} />
      <span aria-hidden="true" className="absolute inset-0 rounded-[6px] shadow-[inset_0_0_0_0.5px_var(--settings-edge,var(--hairline))]" />
    </span>
  );
}
