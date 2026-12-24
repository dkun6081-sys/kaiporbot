import { mcpServerConnected } from "@/lib/hosted-mcp-apps";
import { useState } from "react";
import { ExternalLink, Loader2, PlugZap } from "lucide-react";
import { canUseMcpServer } from "../../shared/tool-scope";
import { cn } from "@/lib/cn";
import { openExternalLink } from "@/lib/app-links";
import { isPlaceId } from "@/lib/place-chat";
import { mcpServersOfBot, mcpSwitch } from "@/lib/mcp-servers";
import { t } from "@/lib/i18n";
import { useOwnerOrAdmin } from "@/lib/use-owner-or-admin";
import { useStoreActions, useStoreSelector } from "@/state/store-select";
import type { FinanceMcpApp } from "@/lib/finance-mcp-apps";
import type { McpServerListing } from "./mcp-draft";
import { Switch } from "./SettingsPrimitives";

export function FinanceMcpSetupCard({ app, server, servers, onOpenMcp }: { app: FinanceMcpApp; server?: McpServerListing; servers: McpServerListing[]; onOpenMcp(): void }) {
  const [saving, setSaving] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const admin = useOwnerOrAdmin();
  const { dispatch, flushBotPatches } = useStoreActions();
  const bots = useStoreSelector(state => state.bots)?.filter(bot => !bot.hidden && !isPlaceId(bot.id) && (!server?.bot || server.bot === bot.id)) ?? [];
  const ready = server && mcpServerConnected(server) && !server.keyOff;
  const rows = server ? bots.map(bot => ({ bot, allowed: bot.mcpServers?.includes(server.name) === true,
    unavailable: !ready || server.offFor?.includes(bot.id) || !canUseMcpServer(bot.toolScope, server.name) })) : [];
  const change = async ({ bot, allowed }: typeof rows[number]) => {
    if (!server || !admin || saving) return;
    setSaving(bot.id); setFailed(false);
    try {
      const mcpServers = mcpSwitch(mcpServersOfBot(servers, bot.id), bot.mcpServers, server.name);
      dispatch({ type: "updateBot", botId: bot.id, patch: { mcpServers } });
      const saved = await flushBotPatches(bot.id);
      if (saved?.id !== bot.id || !Array.isArray(saved.mcpServers) || saved.mcpServers.includes(server.name) === allowed) setFailed(true);
    } catch { setFailed(true); } finally { setSaving(null); }
  };
  return (
    <div data-finance-app={app.id} className="flex min-w-0 flex-col rounded-xl px-2 py-2 transition-colors hover:bg-raised/40">
      <div className="flex items-center gap-3">
        <img className="size-10 shrink-0" src={app.icon} alt="" />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-[14px] font-semibold leading-5 text-ink">{app.label}</span>
            {ready && <span className="rounded-full bg-success/10 px-1.5 text-[11px] font-medium text-success">{t("finance.configured")}</span>}
          </div>
          <p className="truncate text-[13px] leading-[18px] text-ink-secondary">{t("finance.subtitle")}</p>
        </div>
        <button type="button" onClick={onOpenMcp} className={cn("inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium", server ? "bg-control/80 text-ink" : "bg-ink text-app hover:opacity-90")}>
          <PlugZap size={14} aria-hidden="true" />{t(server ? "finance.manage" : "finance.add")}
        </button>
      </div>
      <div className="ps-[52px]">
        <p className="mt-2 text-[12px] leading-relaxed text-ink-secondary">{t(app.setupHintKey)}</p>
        <button type="button" onClick={() => void openExternalLink(app.setupUrl)} className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-accent-text hover:underline">
          {t("finance.openOfficialGuide")}<ExternalLink size={11} aria-hidden="true" />
        </button>
        {server && <details className="mt-2 text-[12px] text-ink-secondary">
          <summary className="cursor-pointer font-medium">{t("hostedMcp.assign")} · {server.name}</summary>
          <p className="my-2 leading-relaxed">{t("hostedMcp.accessHint")}</p>
          {!rows.length && <p>{t("hostedMcp.noBots")}</p>}
          {rows.map(row => <div key={row.bot.id} className="flex items-center gap-2 py-1.5">
            <span className="min-w-0 flex-1 truncate text-[13px] text-ink" title={row.bot.name}>{row.bot.name}</span>
            <span>{saving === row.bot.id ? t("hostedMcp.pending") : row.unavailable ? t("hostedMcp.unavailable") : t(row.allowed ? "hostedMcp.botAllowed" : "hostedMcp.botNotAllowed")}</span>
            {saving === row.bot.id && <Loader2 size={13} className="animate-spin" />}
            <Switch checked={row.allowed} aria-label={t("hostedMcp.grant", { name: row.bot.name, service: app.label })}
              disabled={!admin || !!saving || (!row.allowed && !!row.unavailable)} onClick={() => void change(row)} />
          </div>)}
          {failed && <p role="alert" className="text-danger">{t("hostedMcp.saveFailed")}</p>}
        </details>}
      </div>
    </div>
  );
}
