// Life OS — Base Service Utilities Test Suite

import { describe, it, expect } from 'vitest';
import {
  ServiceError,
  parsePagination,
  handleServiceError,
} from '../../src/lib/services/base.service';
import { API_ERROR_CODES } from '@lifeos/contracts';
import { USER_A, USER_B, createAuthenticatedRequest } from '../helpers/test-auth';
import { verifyAccessToken } from '../../src/lib/auth/jwt';

describe('Base Service Infrastructure', () => {
  describe('ServiceError', () => {
    it('creates notFound error with 404 status and NOT_FOUND code', () => {
      const err = ServiceError.notFound('Item missing');
      expect(err.status).toBe(404);
      expect(err.code).toBe(API_ERROR_CODES.NOT_FOUND);
      expect(err.message).toBe('Item missing');
    });

    it('creates forbidden error with 403 status and FORBIDDEN code', () => {
      const err = ServiceError.forbidden('Access denied');
      expect(err.status).toBe(403);
      expect(err.code).toBe(API_ERROR_CODES.FORBIDDEN);
    });

    it('creates badRequest error with 400 status and VALIDATION_ERROR code', () => {
      const err = ServiceError.badRequest('Invalid payload', [{ code: 'INVALID', messageKey: 'ERR' }]);
      expect(err.status).toBe(400);
      expect(err.code).toBe(API_ERROR_CODES.VALIDATION_ERROR);
      expect(err.details).toHaveLength(1);
    });

    it('creates conflict error with 409 status and CONFLICT code', () => {
      const err = ServiceError.conflict('Already exists');
      expect(err.status).toBe(409);
      expect(err.code).toBe(API_ERROR_CODES.CONFLICT);
    });
  });

  describe('parsePagination', () => {
    it('uses standard defaults when parameters are omitted', () => {
      const parsed = parsePagination();
      expect(parsed.page).toBe(1);
      expect(parsed.limit).toBe(20);
      expect(parsed.skip).toBe(0);
      expect(parsed.take).toBe(20);
    });

    it('calculates skip correctly for page > 1', () => {
      const parsed = parsePagination({ page: 3, limit: 10 });
      expect(parsed.page).toBe(3);
      expect(parsed.limit).toBe(10);
      expect(parsed.skip).toBe(20);
      expect(parsed.take).toBe(10);
    });

    it('clamps limit to maximum bounds', () => {
      const parsed = parsePagination({ limit: 500 });
      expect(parsed.limit).toBe(100);
      expect(parsed.take).toBe(100);
    });

    it('handles negative or invalid values gracefully', () => {
      const parsed = parsePagination({ page: -5, limit: 0 });
      expect(parsed.page).toBe(1);
      expect(parsed.limit).toBe(20);
      expect(parsed.skip).toBe(0);
    });
  });

  describe('handleServiceError', () => {
    it('translates ServiceError into standardized ApiErrorResponse', async () => {
      const res = handleServiceError(ServiceError.notFound('Resource absent'));
      expect(res.status).toBe(404);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe(API_ERROR_CODES.NOT_FOUND);
      expect(json.error.message).toBe('Resource absent');
    });

    it('sanitizes unexpected exceptions to 500 INTERNAL_ERROR', async () => {
      const res = handleServiceError(new Error('Sensitive database leak detail'));
      expect(res.status).toBe(500);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe(API_ERROR_CODES.INTERNAL_ERROR);
      expect(json.error.message).not.toContain('Sensitive database leak detail');
    });
  });

  describe('Test Authentication Helper', () => {
    it('generates verifiable bearer token for User A and User B', async () => {
      const reqA = await createAuthenticatedRequest('https://lifeos.internal/api/test', USER_A);
      const authHeaderA = reqA.headers.get('Authorization');
      expect(authHeaderA).toBeDefined();
      const tokenA = authHeaderA!.replace('Bearer ', '');
      const payloadA = await verifyAccessToken(tokenA);
      expect(payloadA.sub).toBe(USER_A.id);
      expect(payloadA.email).toBe(USER_A.email);

      const reqB = await createAuthenticatedRequest('https://lifeos.internal/api/test', USER_B);
      const authHeaderB = reqB.headers.get('Authorization');
      const tokenB = authHeaderB!.replace('Bearer ', '');
      const payloadB = await verifyAccessToken(tokenB);
      expect(payloadB.sub).toBe(USER_B.id);
      expect(payloadB.email).toBe(USER_B.email);
    });
  });
});
