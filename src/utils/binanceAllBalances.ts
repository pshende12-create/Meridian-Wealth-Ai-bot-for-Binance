/**
 * Pure business logic for aggregating all Binance account wallet balances
 * (Spot, USDT-M Futures, Funding, Simple Earn Flexible/Locked, and Cross Margin)
 * with live USD pricing, LD* Earn token resolution, and per-wallet summaries.
 */

export type BinanceWalletType = 'spot' | 'futures' | 'funding' | 'earn' | 'margin';

export interface RawBinanceWalletAsset {
  wallet: BinanceWalletType;
  asset: string;
  free: number;
  locked: number;
  unrealizedPnlUsd?: number;
  aprPct?: number;
  subLabel?: string; // e.g. 'Flexible Earn', 'Locked Earn', 'USDT-M Futures'
}

export interface BinanceWalletAssetRow {
  id: string;
  wallet: BinanceWalletType;
  walletLabel: string;
  asset: string;
  pricingSymbol: string;
  free: number;
  locked: number;
  total: number;
  usdPrice: number;
  usdValue: number;
  unrealizedPnlUsd: number;
  allocationPct: number;
  aprPct?: number;
  subLabel?: string;
}

export interface BinanceWalletBucketSummary {
  wallet: BinanceWalletType;
  label: string;
  status: 'connected' | 'empty' | 'unavailable';
  totalUsdValue: number;
  availableUsdValue: number;
  lockedUsdValue: number;
  unrealizedPnlUsd: number;
  assetCount: number;
  note?: string;
}

export interface BinanceAllBalancesSummary {
  configured: boolean;
  connected: boolean;
  endpointHost: string;
  grandTotalUsd: number;
  totalAvailableUsd: number;
  totalLockedUsd: number;
  totalUnrealizedPnlUsd: number;
  totalAssetRows: number;
  uniqueAssetsCount: number;
  wallets: BinanceWalletBucketSummary[];
  assets: BinanceWalletAssetRow[];
  syncedAtIso: string;
  message: string;
}

export const BINANCE_WALLET_LABELS: Record<BinanceWalletType, string> = {
  spot: 'Spot Wallet',
  futures: 'USDT-M Futures',
  funding: 'Funding / Pay',
  earn: 'Simple Earn',
  margin: 'Cross Margin',
};

const USD_STABLECOINS = new Set([
  'USDT',
  'USDC',
  'FDUSD',
  'BUSD',
  'TUSD',
  'USDP',
  'DAI',
  'USD',
  'PYUSD',
  'USDE',
  'RLUSD',
  'BFUSD',
]);

/**
 * Returns true if the Binance asset code is a Simple Earn Flexible receipt mirror token
 * (e.g. LDBNB, LDSOL, LDUSDT, LDBTC, LDETH, LDDOGE). Real 3-letter ticker LDO is excluded.
 */
export function isBinanceEarnReceiptToken(rawAsset: string): boolean {
  const clean = String(rawAsset || '').trim().toUpperCase();
  return clean.startsWith('LD') && clean.length >= 4;
}

/**
 * Normalizes Binance wrapped/earn asset codes (e.g. LDUSDT -> USDT, LDBNB -> BNB, BETH -> ETH)
 * for accurate live USD pricing.
 */
export function resolveBinancePricingSymbol(rawAsset: string): string {
  const clean = String(rawAsset || '').trim().toUpperCase();
  if (!clean) return '';
  if (isBinanceEarnReceiptToken(clean)) {
    return clean.slice(2);
  }
  if (clean === 'BETH' || clean === 'WBETH') {
    return 'ETH';
  }
  if (clean === 'BNSOL') {
    return 'SOL';
  }
  return clean;
}

/**
 * Resolves live USD price for any Binance asset using the Spot ticker price map
 * (e.g. { BTCUSDT: 68000, ETHUSDT: 2500, USDTTRY: 34, ... }).
 */
export function resolveAssetUsdPrice(
  rawAsset: string,
  priceMap: Record<string, number>
): number {
  const sym = resolveBinancePricingSymbol(rawAsset);
  if (!sym) return 0;
  if (USD_STABLECOINS.has(sym)) return 1;

  // Direct USDT / USDC / FDUSD quote pairs
  for (const quote of ['USDT', 'USDC', 'FDUSD', 'BUSD']) {
    const direct = priceMap[`${sym}${quote}`];
    if (Number.isFinite(direct) && direct > 0) {
      return direct;
    }
  }

  // Inverse fiat/stable pair (e.g. USDTINR or USDTTRY -> 1 / price)
  const inverseUsdt = priceMap[`USDT${sym}`];
  if (Number.isFinite(inverseUsdt) && inverseUsdt > 0) {
    return Number((1 / inverseUsdt).toFixed(8));
  }

  // BTC bridge fallback (e.g. XXXBTC * BTCUSDT)
  const btcQuote = priceMap[`${sym}BTC`];
  const btcUsd = priceMap.BTCUSDT || priceMap.BTCUSDC || 0;
  if (Number.isFinite(btcQuote) && btcQuote > 0 && btcUsd > 0) {
    return btcQuote * btcUsd;
  }

  // ETH bridge fallback
  const ethQuote = priceMap[`${sym}ETH`];
  const ethUsd = priceMap.ETHUSDT || priceMap.ETHUSDC || 0;
  if (Number.isFinite(ethQuote) && ethQuote > 0 && ethUsd > 0) {
    return ethQuote * ethUsd;
  }

  return 0;
}

export function aggregateBinanceAllBalances(input: {
  configured: boolean;
  connected: boolean;
  endpointHost: string;
  rawAssets: RawBinanceWalletAsset[];
  walletStatuses: Partial<Record<BinanceWalletType, { status: 'connected' | 'empty' | 'unavailable'; note?: string }>>;
  priceMap: Record<string, number>;
  syncedAtIso?: string;
  message?: string;
}): BinanceAllBalancesSummary {
  const syncedAtIso = input.syncedAtIso || new Date().toISOString();
  const walletOrder: BinanceWalletType[] = ['spot', 'futures', 'funding', 'earn', 'margin'];

  // Collect underlying symbols already present in Simple Earn so Spot LD* receipt tokens are never double-counted
  const earnUnderlyingSet = new Set<string>();
  for (const item of input.rawAssets) {
    if (item.wallet === 'earn') {
      const sym = resolveBinancePricingSymbol(item.asset);
      if (sym) earnUnderlyingSet.add(sym);
    }
  }
  const earnWalletAvailable = input.walletStatuses.earn?.status !== 'unavailable';

  // Merge duplicate (wallet + asset + subLabel) entries safely
  const merged = new Map<string, RawBinanceWalletAsset>();
  for (const item of input.rawAssets) {
    let wallet = item.wallet;
    let asset = String(item.asset || '').trim().toUpperCase();
    let subLabel = item.subLabel;
    const free = Math.max(0, Number(item.free) || 0);
    const locked = Math.max(0, Number(item.locked) || 0);
    const pnl = Number.isFinite(Number(item.unrealizedPnlUsd)) ? Number(item.unrealizedPnlUsd) : 0;
    if (!asset || (free <= 0 && locked <= 0 && Math.abs(pnl) < 0.0001)) continue;

    // Binance Spot emits LD* receipt tokens mirroring Simple Earn Flexible holdings.
    // Drop them when Simple Earn is already synced to avoid 2x double-counting;
    // if Simple Earn API is unavailable, surface them cleanly under Simple Earn instead.
    if (wallet === 'spot' && isBinanceEarnReceiptToken(asset)) {
      const underlying = asset.slice(2);
      if (earnUnderlyingSet.has(underlying) || earnWalletAvailable) {
        continue;
      }
      wallet = 'earn';
      asset = underlying;
      subLabel = 'Flexible Earn (LD)';
    }

    const key = `${wallet}:${asset}:${subLabel || ''}`;
    const existing = merged.get(key);
    if (existing) {
      existing.free += free;
      existing.locked += locked;
      existing.unrealizedPnlUsd = (existing.unrealizedPnlUsd || 0) + pnl;
    } else {
      merged.set(key, {
        wallet,
        asset,
        free,
        locked,
        unrealizedPnlUsd: pnl,
        aprPct: item.aprPct,
        subLabel,
      });
    }
  }

  const prelimRows: BinanceWalletAssetRow[] = [];
  for (const [key, item] of merged.entries()) {
    const pricingSymbol = resolveBinancePricingSymbol(item.asset);
    const usdPrice = resolveAssetUsdPrice(item.asset, input.priceMap);
    const total = Number((item.free + item.locked).toFixed(8));
    const unrealizedPnlUsd = Number((item.unrealizedPnlUsd || 0).toFixed(2));
    const baseUsd = total * usdPrice;
    const usdValue = Number(Math.max(0, baseUsd + unrealizedPnlUsd).toFixed(2));

    prelimRows.push({
      id: key,
      wallet: item.wallet,
      walletLabel: BINANCE_WALLET_LABELS[item.wallet],
      asset: item.asset,
      pricingSymbol,
      free: Number(item.free.toFixed(8)),
      locked: Number(item.locked.toFixed(8)),
      total,
      usdPrice,
      usdValue,
      unrealizedPnlUsd,
      allocationPct: 0,
      aprPct: item.aprPct,
      subLabel: item.subLabel,
    });
  }

  const grandTotalUsd = Number(
    prelimRows.reduce((sum, r) => sum + r.usdValue, 0).toFixed(2)
  );
  const totalAvailableUsd = Number(
    prelimRows.reduce((sum, r) => sum + r.free * r.usdPrice, 0).toFixed(2)
  );
  const totalLockedUsd = Number(
    prelimRows.reduce((sum, r) => sum + r.locked * r.usdPrice, 0).toFixed(2)
  );
  const totalUnrealizedPnlUsd = Number(
    prelimRows.reduce((sum, r) => sum + r.unrealizedPnlUsd, 0).toFixed(2)
  );

  const assets = prelimRows
    .map((r) => ({
      ...r,
      allocationPct:
        grandTotalUsd > 0 ? Number(((r.usdValue / grandTotalUsd) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.usdValue - a.usdValue || b.total - a.total || a.asset.localeCompare(b.asset));

  const uniqueAssetSet = new Set(assets.map((a) => a.pricingSymbol || a.asset));

  const wallets: BinanceWalletBucketSummary[] = walletOrder.map((w) => {
    const wRows = assets.filter((r) => r.wallet === w);
    const totalUsdValue = Number(wRows.reduce((s, r) => s + r.usdValue, 0).toFixed(2));
    const availableUsdValue = Number(
      wRows.reduce((s, r) => s + r.free * r.usdPrice, 0).toFixed(2)
    );
    const lockedUsdValue = Number(
      wRows.reduce((s, r) => s + r.locked * r.usdPrice, 0).toFixed(2)
    );
    const unrealizedPnlUsd = Number(
      wRows.reduce((s, r) => s + r.unrealizedPnlUsd, 0).toFixed(2)
    );
    const statusMeta = input.walletStatuses[w];
    const resolvedStatus: 'connected' | 'empty' | 'unavailable' =
      statusMeta?.status === 'unavailable'
        ? 'unavailable'
        : wRows.length > 0
          ? 'connected'
          : statusMeta?.status || (input.connected ? 'empty' : 'unavailable');

    return {
      wallet: w,
      label: BINANCE_WALLET_LABELS[w],
      status: resolvedStatus,
      totalUsdValue,
      availableUsdValue,
      lockedUsdValue,
      unrealizedPnlUsd,
      assetCount: wRows.length,
      note: statusMeta?.note,
    };
  });

  const activeWalletsCount = wallets.filter((w) => w.assetCount > 0).length;
  const defaultMsg = !input.configured
    ? 'Configure your Binance API keys in Settings → Secrets (Read-Only / Trade, Withdrawals OFF) to load all live Binance wallet balances.'
    : !input.connected
      ? 'Could not reach Binance API from this server right now. Check API IP whitelist or static proxy in AI Bot → Live Setup.'
      : `Synced ${assets.length} non-zero asset balances across ${activeWalletsCount} active Binance wallet${activeWalletsCount === 1 ? '' : 's'} (Total $${grandTotalUsd.toFixed(2)}).`;

  return {
    configured: input.configured,
    connected: input.connected,
    endpointHost: input.endpointHost,
    grandTotalUsd,
    totalAvailableUsd,
    totalLockedUsd,
    totalUnrealizedPnlUsd,
    totalAssetRows: assets.length,
    uniqueAssetsCount: uniqueAssetSet.size,
    wallets,
    assets,
    syncedAtIso,
    message: input.message || defaultMsg,
  };
}
