import { Clapperboard, ExternalLink, MessageCircle, NotebookText } from "lucide-react";
import { openExternalLink } from "@/lib/app-links";
import { t } from "@/lib/i18n";

export type ChinaSocialPlatform = "douyin" | "channels" | "xiaohongshu";

const PUBLISHERS: Record<ChinaSocialPlatform, { url: string; icon: typeof Clapperboard; color: string }> = {
  douyin: { url: "https://creator.douyin.com/", icon: Clapperboard, color: "#111111" },
  channels: { url: "https://channels.weixin.qq.com/", icon: MessageCircle, color: "#07c160" },
  xiaohongshu: { url: "https://creator.xiaohongshu.com/", icon: NotebookText, color: "#ff2442" },
};

/** Opens a platform's official publishing workspace. It does not claim API account authorization or publication. */
export function ChinaSocialCard({ platform }: { platform: ChinaSocialPlatform }) {
  const item = PUBLISHERS[platform];
  const Icon = item.icon;
  const open = () => { void openExternalLink(item.url).catch(() => {}); };

  return (
    <article data-native-card={platform} data-social-workflow="manual" className="min-w-0 rounded-xl px-2 py-2 transition-colors hover:bg-raised/40">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-[8px] text-white" style={{ backgroundColor: item.color }} aria-hidden="true">
          <Icon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[14px] font-semibold text-ink">{t(`chinaSocial.${platform}.title`)}</h3>
          <p className="text-[12px] text-ink-secondary">{t("chinaSocial.manualStatus")}</p>
        </div>
        <button type="button" onClick={open} className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-control/80 px-3 text-[12px] font-medium text-ink hover:bg-raised-hover">
          {t("chinaSocial.openOfficial")}
          <ExternalLink size={13} aria-hidden="true" />
        </button>
      </div>
      <p className="ps-[52px] pt-1 text-[12px] leading-relaxed text-ink-secondary">{t(`chinaSocial.${platform}.description`)}</p>
    </article>
  );
}
