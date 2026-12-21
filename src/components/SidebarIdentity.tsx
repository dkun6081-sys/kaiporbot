import { productName } from "@/lib/brand";
import { AppIcon } from "./AppIcon";
import { OrganizationIdentity } from "./OrganizationIdentity";

export function SidebarIdentity({ compact = false, showKaiporBrand = false }: { compact?: boolean; showKaiporBrand?: boolean }) {
  return <>
    {showKaiporBrand && <div data-kaipor-brand className={`flex h-9 shrink-0 items-center gap-2 ${compact ? "justify-center px-2" : "px-4"}`}>
      <AppIcon size={22} />
      <span className={`min-w-0 truncate text-[13px] font-medium text-ink ${compact ? "sr-only" : ""}`}>{productName()}</span>
    </div>}
    <OrganizationIdentity compact={compact} />
  </>;
}
