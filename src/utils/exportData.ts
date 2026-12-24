import type {
  CountryCode,
  CurrencyAccount,
  CurrencyCode,
  GlobalMarketAsset,
  Holding,
  MarketAlert,
} from '../types';
import { getCountryConfig } from './country';
import {
  ASSET_CLASS_LABELS,
  convertCurrency,
  formatMoney,
  type PortfolioSummary,
  type RiskAssessment,
} from './finance';
import type { AssetScreenerRow } from './screener';

export type ExportDatasetKind =
  | 'screener'
  | 'portfolio'
  | 'opportunities'
  | 'complete';

export interface InstitutionalExportPayload {
  kind: ExportDatasetKind;
  baseCurrency: CurrencyCode;
  preferredCountry: CountryCode;
  searchQuery?: string;
  screenerRows: AssetScreenerRow[];
  holdings: Holding[];
  accounts: CurrencyAccount[];
  alerts: MarketAlert[];
  summary: PortfolioSummary;
  risk: RiskAssessment;
  generatedAtIso?: string;
}

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsvString(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function filterScreenerRowsForExport(
  rows: AssetScreenerRow[],
  query: string
): AssetScreenerRow[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter(
    (r) =>
      r.symbol.toLowerCase().includes(q) ||
      r.name.toLowerCase().includes(q) ||
      r.exchange.toLowerCase().includes(q) ||
      r.region.toLowerCase().includes(q) ||
      r.signal.toLowerCase().includes(q) ||
      r.bias.toLowerCase().includes(q) ||
      ASSET_CLASS_LABELS[r.assetClass].toLowerCase().includes(q)
  );
}

export function buildInstitutionalCsv(payload: InstitutionalExportPayload): {
  filename: string;
  csv: string;
  rowCount: number;
} {
  const dateStamp = (payload.generatedAtIso || new Date().toISOString()).slice(0, 10);
  const country = getCountryConfig(payload.preferredCountry);
  const filteredScreener = filterScreenerRowsForExport(
    payload.screenerRows,
    payload.searchQuery || ''
  );

  if (payload.kind === 'portfolio') {
    const headers = [
      'Symbol',
      'Asset Name',
      'Asset Class',
      'Exchange',
      'Quantity',
      'Avg Cost (Native)',
      'Current Price (Native)',
      `Market Value (${payload.baseCurrency})`,
      'Portfolio Weight (%)',
      `Unrealized P&L (${payload.baseCurrency})`,
      'Unrealized P&L (%)',
      '24h Change (%)',
      'Est. Annual Vol (%)',
      'Screener Signal',
      'Bullish Bias (%)',
    ];
    const signalMap = new Map(payload.screenerRows.map((r) => [r.symbol, r]));
    const rows = payload.holdings.map((h) => {
      const valueBase = convertCurrency(h.quantity * h.currentPrice, h.currency, payload.baseCurrency);
      const costBase = convertCurrency(h.quantity * h.avgBuyPrice, h.currency, payload.baseCurrency);
      const pnlBase = valueBase - costBase;
      const pnlPct = costBase > 0 ? (pnlBase / costBase) * 100 : 0;
      const weightPct = payload.summary.totalNetWorth > 0 ? (valueBase / payload.summary.totalNetWorth) * 100 : 0;
      const sig = signalMap.get(h.symbol);
      return [
        h.symbol,
        h.name,
        ASSET_CLASS_LABELS[h.assetClass],
        h.exchange,
        h.quantity,
        `${h.avgBuyPrice.toFixed(2)} ${h.currency}`,
        `${h.currentPrice.toFixed(2)} ${h.currency}`,
        valueBase.toFixed(2),
        weightPct.toFixed(2),
        pnlBase.toFixed(2),
        pnlPct.toFixed(2),
        h.change24h.toFixed(2),
        h.volatility,
        sig?.signal ?? 'HOLD',
        sig?.bullishPct ?? 50,
      ];
    });
    return {
      filename: `AI-Research-Pro-Portfolio-${payload.baseCurrency}-${dateStamp}.csv`,
      csv: toCsvString(headers, rows),
      rowCount: rows.length,
    };
  }

  if (payload.kind === 'opportunities') {
    const leaders = filteredScreener
      .filter((r) => r.signal === 'STRONG BUY' || r.signal === 'BUY')
      .sort((a, b) => b.bullishPct - a.bullishPct);
    const headers = [
      'Rank',
      'Symbol',
      'Asset Name',
      'Region',
      'Exchange',
      'Signal',
      'Bias',
      'Bullish %',
      'Bearish %',
      'Conviction /100',
      `Price (${payload.baseCurrency})`,
      '24h %',
      'Support / Stop-Loss',
      'Target / Resistance',
      'Risk/Reward',
      'Valuation',
      'Key Rationale',
      'Verified Data Source',
    ];
    const rows = leaders.map((r, i) => [
      i + 1,
      r.symbol,
      r.name,
      r.region,
      r.exchange,
      r.signal,
      r.bias,
      `${r.bullishPct}%`,
      `${r.bearishPct}%`,
      r.convictionScore,
      r.priceInBase.toFixed(r.priceInBase < 5 ? 4 : 2),
      `${r.change24h >= 0 ? '+' : ''}${r.change24h.toFixed(2)}%`,
      r.supportLevel,
      r.resistanceLevel,
      `${r.riskRewardRatio}x`,
      r.valuationMetric,
      r.signalReason,
      r.dataSourceLabel,
    ]);
    return {
      filename: `AI-Research-Pro-Opportunities-${payload.baseCurrency}-${dateStamp}.csv`,
      csv: toCsvString(headers, rows),
      rowCount: rows.length,
    };
  }

  if (payload.kind === 'complete') {
    const headers = [
      'Section',
      'Symbol / Metric',
      'Name / Category',
      'Region / Exchange',
      'Signal / Status',
      'Bullish %',
      'Bearish %',
      `Value / Price (${payload.baseCurrency})`,
      '24h / Delta %',
      'Volatility / Risk',
      'Technicals / Notes',
      'Source',
    ];
    const rows: (string | number)[][] = [
      [
        'EXECUTIVE SUMMARY',
        'Total Net Worth',
        `${country.name} (${payload.baseCurrency})`,
        'Consolidated',
        payload.risk.riskTier,
        '',
        '',
        payload.summary.totalNetWorth.toFixed(2),
        `${payload.summary.unrealizedPnlPct.toFixed(2)}%`,
        `${payload.risk.weightedVolatilityPct}% ann. vol`,
        `Sharpe ${payload.risk.sharpeProxy.toFixed(2)} · Diversification ${payload.risk.diversificationScore}/100`,
        'Smart Investment- AI Research',
      ],
      ...filteredScreener.map((r) => [
        'MARKET SCREENER',
        r.symbol,
        r.name,
        `${r.region} · ${r.exchange}`,
        `${r.signal} (${r.bias})`,
        `${r.bullishPct}%`,
        `${r.bearishPct}%`,
        r.priceInBase.toFixed(r.priceInBase < 5 ? 4 : 2),
        `${r.change24h >= 0 ? '+' : ''}${r.change24h.toFixed(2)}%`,
        `${r.volatility}%`,
        `RSI ${r.rsi14} · ${r.trend50vs200} · ${r.valuationMetric} · R:R ${r.riskRewardRatio}x`,
        r.dataSourceLabel,
      ]),
      ...payload.holdings.map((h) => {
        const val = convertCurrency(h.quantity * h.currentPrice, h.currency, payload.baseCurrency);
        return [
          'PORTFOLIO HOLDING',
          h.symbol,
          h.name,
          h.exchange,
          `${h.quantity} units`,
          '',
          '',
          val.toFixed(2),
          `${h.change24h >= 0 ? '+' : ''}${h.change24h.toFixed(2)}%`,
          `${h.volatility}%`,
          `Avg Cost ${h.avgBuyPrice} ${h.currency}`,
          'Portfolio Ledger',
        ];
      }),
      ...payload.accounts.map((a) => [
        'CASH ACCOUNT',
        a.currency,
        a.label,
        a.institution,
        `${a.apy}% APY`,
        '',
        '',
        convertCurrency(a.balance, a.currency, payload.baseCurrency).toFixed(2),
        '0.00%',
        '0%',
        `Native Balance: ${a.balance.toFixed(2)} ${a.currency}`,
        'Multi-Currency Treasury',
      ]),
      ...payload.alerts.map((al) => [
        'PRICE ALERT',
        al.symbol,
        al.assetName,
        al.active ? 'Active' : 'Paused',
        al.triggered ? 'Triggered' : 'Monitoring',
        '',
        '',
        al.targetPrice,
        '',
        '',
        `Condition: ${al.condition} ${al.targetPrice}`,
        'Pro Alert Engine',
      ]),
    ];
    return {
      filename: `AI-Research-Pro-Master-Dossier-${payload.baseCurrency}-${dateStamp}.csv`,
      csv: toCsvString(headers, rows),
      rowCount: rows.length,
    };
  }

  // Default: 'screener'
  const headers = [
    'Symbol',
    'Asset Name',
    'Asset Class',
    'Region',
    'Exchange',
    'Buy/Sell Signal',
    'Bias',
    'Bullish %',
    'Bearish %',
    'Conviction Score',
    `Price (${payload.baseCurrency})`,
    'Native Price',
    '24h Change (%)',
    'Annualized Vol (%)',
    'RSI (14)',
    'MACD Signal',
    'MA Trend',
    `Support (${payload.baseCurrency})`,
    `Resistance (${payload.baseCurrency})`,
    'Risk/Reward',
    'Valuation',
    'Market Cap',
    '24h Volume',
    'Signal Rationale',
    'Data Source',
  ];

  const rows = filteredScreener.map((r) => [
    r.symbol,
    r.name,
    ASSET_CLASS_LABELS[r.assetClass],
    r.region,
    r.exchange,
    r.signal,
    r.bias,
    `${r.bullishPct}%`,
    `${r.bearishPct}%`,
    r.convictionScore,
    r.priceInBase.toFixed(r.priceInBase < 5 ? 4 : 2),
    `${r.nativePrice} ${r.nativeCurrency}`,
    r.change24h.toFixed(2),
    r.volatility,
    r.rsi14,
    r.macdSignal,
    r.trend50vs200,
    r.supportLevel,
    r.resistanceLevel,
    `${r.riskRewardRatio}x`,
    r.valuationMetric,
    r.asset.marketCapLabel,
    r.asset.volumeLabel,
    r.signalReason,
    r.dataSourceLabel,
  ]);

  return {
    filename: `AI-Research-Pro-Screener-${payload.baseCurrency}-${dateStamp}.csv`,
    csv: toCsvString(headers, rows),
    rowCount: rows.length,
  };
}

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadInstitutionalCsv(payload: InstitutionalExportPayload): {
  filename: string;
  rowCount: number;
} {
  const { filename, csv, rowCount } = buildInstitutionalCsv(payload);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerBrowserDownload(blob, filename);
  return { filename, rowCount };
}

export async function downloadInstitutionalPdf(
  payload: InstitutionalExportPayload
): Promise<{ filename: string; rowCount: number }> {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableModule.default;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const dateStamp = (payload.generatedAtIso || new Date().toISOString()).slice(0, 10);
  const country = getCountryConfig(payload.preferredCountry);
  const filteredScreener = filterScreenerRowsForExport(
    payload.screenerRows,
    payload.searchQuery || ''
  );

  const pageWidth = doc.internal.pageSize.getWidth();

  // Institutional Obsidian & Gold Header Band
  doc.setFillColor(10, 15, 29);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setFillColor(212, 175, 55);
  doc.rect(0, 66, pageWidth, 2.5, 'F');

  doc.setTextColor(245, 208, 111);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('SMART INVESTMENT- AI RESEARCH — INSTITUTIONAL RESEARCH TEAR-SHEET', 32, 30);

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const reportTitle =
    payload.kind === 'portfolio'
      ? 'Portfolio Holdings & Risk Dossier'
      : payload.kind === 'opportunities'
        ? 'High-Conviction Buy Opportunities Matrix'
        : payload.kind === 'complete'
          ? 'Complete Master Institutional Dossier'
          : 'Multi-Asset Buy/Sell & Bullish vs. Bearish Screener';
  doc.text(
    `${reportTitle}  |  Region: ${country.name}  |  Currency: ${payload.baseCurrency}  |  Date: ${dateStamp}${
      payload.searchQuery?.trim() ? `  |  Filter: "${payload.searchQuery.trim()}"` : ''
    }`,
    32,
    49
  );

  // Executive KPI Strip
  const bullishCount = filteredScreener.filter((r) => r.bias === 'Bullish').length;
  const bearishCount = filteredScreener.filter((r) => r.bias === 'Bearish').length;
  const strongBuys = filteredScreener.filter((r) => r.signal === 'STRONG BUY').length;

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(32, 82, pageWidth - 64, 42, 6, 6, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(32, 82, pageWidth - 64, 42, 6, 6, 'S');

  const kpis = [
    ['Portfolio Net Worth', formatMoney(payload.summary.totalNetWorth, payload.baseCurrency)],
    ['Risk Profile / Sharpe', `${payload.risk.riskTier} · ${payload.risk.sharpeProxy.toFixed(2)}`],
    ['Screener Breadth', `${bullishCount} Bullish / ${bearishCount} Bearish`],
    ['Strong Buy Signals', `${strongBuys} of ${filteredScreener.length} Assets`],
  ];
  const colW = (pageWidth - 64) / kpis.length;
  kpis.forEach(([label, val], idx) => {
    const x = 44 + idx * colW;
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text(label, x, 97);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.text(val, x, 114);
  });

  let startY = 138;
  let exportedCount = 0;

  if (payload.kind !== 'portfolio') {
    const targetRows =
      payload.kind === 'opportunities'
        ? filteredScreener.filter((r) => r.signal === 'STRONG BUY' || r.signal === 'BUY')
        : filteredScreener;

    exportedCount += targetRows.length;

    autoTable(doc, {
      startY,
      head: [[
        'Ticker',
        'Asset',
        'Exchange',
        'Signal',
        'Bull / Bear',
        `Price (${payload.baseCurrency})`,
        '24h %',
        'RSI',
        'Trend',
        'Support / Target',
        'R:R',
        'Valuation',
      ]],
      body: targetRows.map((r) => [
        r.symbol,
        r.name.slice(0, 26),
        r.exchange,
        r.signal,
        `${r.bullishPct}% / ${r.bearishPct}%`,
        formatMoney(r.priceInBase, payload.baseCurrency),
        `${r.change24h >= 0 ? '+' : ''}${r.change24h.toFixed(2)}%`,
        String(r.rsi14),
        r.trend50vs200,
        `${formatMoney(r.supportLevel, payload.baseCurrency)} / ${formatMoney(r.resistanceLevel, payload.baseCurrency)}`,
        `${r.riskRewardRatio}x`,
        r.valuationMetric,
      ]),
      styles: { fontSize: 7.5, cellPadding: 4.5, textColor: [15, 23, 42] },
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [245, 208, 111],
        fontStyle: 'bold',
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      didParseCell(data) {
        if (data.section === 'body' && data.column.index === 3) {
          const val = String(data.cell.raw || '');
          if (val.includes('BUY')) {
            data.cell.styles.textColor = [13, 110, 79];
            data.cell.styles.fontStyle = 'bold';
          } else if (val.includes('SELL')) {
            data.cell.styles.textColor = [185, 28, 28];
            data.cell.styles.fontStyle = 'bold';
          } else {
            data.cell.styles.textColor = [180, 83, 9];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      },
      margin: { left: 32, right: 32 },
    });

    const lastAuto = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
    startY = (lastAuto?.finalY ?? 380) + 18;
  }

  if (payload.kind === 'portfolio' || payload.kind === 'complete') {
    if (startY > 440) {
      doc.addPage();
      startY = 44;
    }
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Portfolio Holdings & Multi-Currency Allocation', 32, startY);
    startY += 10;

    exportedCount += payload.holdings.length;

    autoTable(doc, {
      startY,
      head: [[
        'Ticker',
        'Instrument',
        'Class',
        'Qty',
        'Avg Cost',
        'Current',
        `Market Value (${payload.baseCurrency})`,
        'Weight %',
        '24h %',
        'Vol %',
      ]],
      body: payload.holdings.map((h) => {
        const val = convertCurrency(h.quantity * h.currentPrice, h.currency, payload.baseCurrency);
        const weight =
          payload.summary.totalNetWorth > 0
            ? (val / payload.summary.totalNetWorth) * 100
            : 0;
        return [
          h.symbol,
          h.name,
          ASSET_CLASS_LABELS[h.assetClass],
          String(h.quantity),
          formatMoney(h.avgBuyPrice, h.currency),
          formatMoney(h.currentPrice, h.currency),
          formatMoney(val, payload.baseCurrency),
          `${weight.toFixed(1)}%`,
          `${h.change24h >= 0 ? '+' : ''}${h.change24h.toFixed(2)}%`,
          `${h.volatility}%`,
        ];
      }),
      styles: { fontSize: 8, cellPadding: 5, textColor: [15, 23, 42] },
      headStyles: {
        fillColor: [13, 110, 79],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 32, right: 32 },
    });
  }

  // Footer disclaimer on every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    const h = doc.internal.pageSize.getHeight();
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Smart Investment- AI Research — Institutional Research Tear-Sheet. Informational research only; verify filings & exchange quotes before placing orders.',
      32,
      h - 18
    );
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - 82, h - 18);
  }

  const filename = `AI-Research-Pro-${payload.kind}-${payload.baseCurrency}-${dateStamp}.pdf`;
  doc.save(filename);
  return { filename, rowCount: exportedCount };
}

export function buildSingleAssetSnapshotCsv(
  asset: GlobalMarketAsset,
  screenerRow: AssetScreenerRow,
  baseCurrency: CurrencyCode
): { filename: string; csv: string } {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const headers = ['Metric', 'Value'];
  const rows: (string | number)[][] = [
    ['Symbol', asset.symbol],
    ['Name', asset.name],
    ['Exchange / Region', `${asset.exchange} (${asset.region})`],
    ['Asset Class', ASSET_CLASS_LABELS[asset.assetClass]],
    ['Screener Signal', screenerRow.signal],
    ['Market Bias', `${screenerRow.bias} (${screenerRow.bullishPct}% Bullish / ${screenerRow.bearishPct}% Bearish)`],
    [`Current Price (${baseCurrency})`, formatMoney(screenerRow.priceInBase, baseCurrency)],
    ['Native Price', formatMoney(asset.price, asset.currency)],
    ['24h Change', `${asset.change24h >= 0 ? '+' : ''}${asset.change24h.toFixed(2)}%`],
    ['RSI (14)', screenerRow.rsi14],
    ['Moving Average Trend', screenerRow.trend50vs200],
    ['MACD Momentum', screenerRow.macdSignal],
    [`Support / Stop-Loss (${baseCurrency})`, formatMoney(screenerRow.supportLevel, baseCurrency)],
    [`Target / Resistance (${baseCurrency})`, formatMoney(screenerRow.resistanceLevel, baseCurrency)],
    ['Risk / Reward Ratio', `${screenerRow.riskRewardRatio}x`],
    ['Valuation Metric', screenerRow.valuationMetric],
    ['Annualized Volatility', `${asset.volatility}%`],
    ['Market Cap', asset.marketCapLabel],
    ['24h Volume', asset.volumeLabel],
    ['Verified Data Source', screenerRow.dataSourceLabel],
  ];
  return {
    filename: `AI-Research-Pro-${asset.symbol.replace(/[^a-zA-Z0-9.-]/g, '_')}-${dateStamp}.csv`,
    csv: toCsvString(headers, rows),
  };
}
