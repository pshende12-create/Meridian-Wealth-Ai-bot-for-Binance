import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOBAL_MARKET_WATCHLIST } from '../data/seedData';
import {
  buildAssetSecurityAudit,
  evaluateSafetyGatedSignal,
  parseGoPlusTokenAudit,
  validateContractAddress,
} from './assetSecurityAudit';

test('validateContractAddress enforces strict EVM and Solana address formats', () => {
  assert.equal(
    validateContractAddress('ETH', '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599').valid,
    true
  );
  assert.equal(validateContractAddress('ETH', '0x12345').valid, false);
  assert.equal(validateContractAddress('BSC', 'not-an-address').valid, false);
  assert.equal(
    validateContractAddress('SOL', 'So11111111111111111111111111111111111111112').valid,
    true
  );
  assert.equal(validateContractAddress('SOL', '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599').valid, false);
});

test('parseGoPlusTokenAudit flags honeypot/modifiable tax as Risks and mintable/blacklist/pause/proxy as Cautions', () => {
  const sampleWlfiLikeToken = {
    token_name: 'Sample High-Caution Token',
    token_symbol: 'WLFI',
    is_honeypot: '0',
    cannot_sell_all: '0',
    selfdestruct: '0',
    owner_change_balance: '0',
    slippage_modifiable: '0',
    is_blacklisted: '1',
    transfer_pausable: '1',
    is_mintable: '1',
    is_proxy: '1',
    is_whitelisted: '0',
    trading_cooldown: '0',
    is_anti_whale: '0',
    is_open_source: '1',
    owner_address: '0x0000000000000000000000000000000000000000',
  };

  const report = parseGoPlusTokenAudit(
    sampleWlfiLikeToken,
    'BSC',
    '0x1111111111111111111111111111111111111111'
  );

  assert.equal(report.riskCount, 0);
  assert.equal(report.cautionCount, 4);
  assert.equal(report.verdict, 'Caution Advised');

  // Safety gate should downgrade STRONG BUY when >= 3 cautions exist
  const gated = evaluateSafetyGatedSignal('STRONG BUY', report);
  assert.equal(gated.wasDowngraded, true);
  assert.equal(gated.effectiveSignal, 'HOLD');
});

test('parseGoPlusTokenAudit blocks STRONG BUY when critical honeypot/self-destruct risks exist', () => {
  const rugToken = {
    token_name: 'Rug Pull Token',
    token_symbol: 'RUG',
    is_honeypot: '1',
    selfdestruct: '1',
    owner_change_balance: '1',
    is_open_source: '0',
  };

  const report = parseGoPlusTokenAudit(
    rugToken,
    'ETH',
    '0x2222222222222222222222222222222222222222'
  );

  assert.ok(report.riskCount >= 4);
  assert.equal(report.verdict, 'High Security Risk');

  const gated = evaluateSafetyGatedSignal('STRONG BUY', report);
  assert.equal(gated.wasDowngraded, true);
  assert.equal(gated.effectiveSignal, 'AUDIT BLOCKED — AVOID');
  assert.equal(gated.bannerTone, 'danger');
});

test('buildAssetSecurityAudit covers Crypto, Indian NSE Stocks, US Stocks, and ETFs cleanly', () => {
  const btc = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'BTC')!;
  const reliance = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'RELIANCE.NS')!;
  const voo = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'VOO')!;

  const btcAudit = buildAssetSecurityAudit(btc);
  assert.equal(btcAudit.mode, 'crypto_onchain');
  assert.equal(btcAudit.riskCount, 0);
  assert.ok(btcAudit.checks.length >= 12);
  assert.ok(btcAudit.knownContracts?.ETH);

  const relianceAudit = buildAssetSecurityAudit(reliance);
  assert.equal(relianceAudit.mode, 'equity_governance');
  assert.equal(relianceAudit.riskCount, 0);
  assert.ok(relianceAudit.checks.some((c) => c.label.includes('SEBI')));

  const vooAudit = buildAssetSecurityAudit(voo);
  assert.equal(vooAudit.mode, 'fund_structural');
  assert.equal(vooAudit.riskCount, 0);
});
