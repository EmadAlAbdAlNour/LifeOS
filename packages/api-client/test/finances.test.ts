// Life OS — Typed API Client Finances Test Suite
// Standards: FR-FIN-001..012, packages/api-client

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LifeOsApiClient } from '../src/client';

describe('LifeOsApiClient Finances Operations', () => {
  let mockFetch: any;
  let client: LifeOsApiClient;

  beforeEach(() => {
    mockFetch = vi.fn();
    client = new LifeOsApiClient({
      baseUrl: 'https://api.lifeos.internal',
      fetch: mockFetch,
    });
  });

  it('lists categories with typed response envelope decoding', async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: [{ id: 'cat-1', name: 'Housing', type: 'EXPENSE' }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const categories = await client.finances.categories.list();
    expect(categories).toHaveLength(1);
    expect(categories[0].name).toBe('Housing');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.lifeos.internal/api/finances/categories',
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('creates transaction with exact decimal string and currency', async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: { id: 'tx-1', amount: '250.00', currency: 'SYP' },
        }),
        { status: 201, headers: { 'content-type': 'application/json' } }
      )
    );

    const tx = await client.finances.transactions.create({
      date: '2026-10-29',
      amount: '250.00',
      currency: 'SYP',
      type: 'EXPENSE',
      categoryId: 'cat-1',
    });

    expect(tx.amount).toBe('250.00');
    expect(tx.currency).toBe('SYP');
  });

  it('fetches cash flow with required month and currency query parameters', async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            currency: 'USD',
            totalIncome: '5000.00',
            totalExpenses: '3200.00',
            netCashFlow: '1800.00',
            savingsRatePercentage: 36,
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const summary = await client.finances.cashFlow.getMonthlySummary('2026-10', 'USD');
    expect(summary.netCashFlow).toBe('1800.00');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.lifeos.internal/api/finances/cash-flow?month=2026-10&currency=USD',
      expect.anything()
    );
  });
});
