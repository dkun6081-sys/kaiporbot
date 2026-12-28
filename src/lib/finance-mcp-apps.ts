import kingdeeMark from "@/assets/finance/xingchen.svg";
import yonyouMark from "@/assets/finance/yonyou.svg";
import { financeMcpAppId, type FinanceMcpAppId } from "../../shared/finance-mcp";

export type { FinanceMcpAppId } from "../../shared/finance-mcp";

export interface FinanceMcpApp {
  readonly id: FinanceMcpAppId;
  readonly label: string;
  readonly keywords: string;
  readonly icon: string;
  readonly setupUrl: string;
  readonly setupHintKey: "finance.kingdee.hint" | "finance.yonyou.hint";
}

export const FINANCE_MCP_APPS: readonly FinanceMcpApp[] = [
  {
    id: "kingdee-xingchen",
    label: "金蝶 AI 星辰",
    keywords: "Kingdee Xingchen 金蝶 金蝶星辰 金蝶星辰会计 云星辰 AI星辰 财务 会计 账套 发票 凭证 报表 MCP API",
    icon: kingdeeMark,
    setupUrl: "https://open.jdy.com/",
    setupHintKey: "finance.kingdee.hint",
  },
  {
    id: "yonyou",
    label: "用友（按产品版本配置）",
    keywords: "Yonyou 用友 YonBIP YonSuite BIP U8 U9 财务 会计 账套 客户 商品 单据 MCP API",
    icon: yonyouMark,
    setupUrl: "https://developer.yonyou.com/",
    setupHintKey: "finance.yonyou.hint",
  },
];

export function financeMcpAppOf(server: { name: string; url?: string }): FinanceMcpApp | undefined {
  const id = financeMcpAppId(server.name, server.url);
  return id ? FINANCE_MCP_APPS.find(app => app.id === id) : undefined;
}

export function financeMcpSearchText(app: FinanceMcpApp): string {
  return `${app.label} ${app.keywords}`;
}
