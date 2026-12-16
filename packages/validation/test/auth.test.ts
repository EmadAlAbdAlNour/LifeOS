import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from '../src/auth/schemas';

describe('Authentication Validation Schemas', () => {
  describe('registerSchema', () => {
    it('accepts valid registration input', () => {
      const result = registerSchema.safeParse({
        email: 'user@example.com',
        password: 'securepassword123',
        name: 'Test User',
        locale: 'en',
        defaultCurrency: 'USD',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.email).toBe('user@example.com');
        expect(result.data.password).toBe('securepassword123');
      }
    });

    it('normalizes email to lowercase and trims whitespace', () => {
      const result = registerSchema.safeParse({
        email: '  USER@Example.COM  ',
        password: 'securepassword123',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.email).toBe('user@example.com');
      }
    });

    it('rejects passwords shorter than 8 characters', () => {
      const result = registerSchema.safeParse({
        email: 'user@example.com',
        password: 'short',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe('VALIDATION_PASSWORD_TOO_SHORT');
      }
    });

    it('rejects passwords exceeding bcrypt 72 UTF-8 bytes limit', () => {
      // 73 ASCII characters = 73 bytes
      const longPassword = 'a'.repeat(73);
      const result = registerSchema.safeParse({
        email: 'user@example.com',
        password: longPassword,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe('VALIDATION_PASSWORD_EXCEEDS_BCRYPT_LIMIT');
      }

      // Multi-byte test: 10 repetitions of 16-byte Arabic phrase = 160 bytes (> 72)
      const multiBytePassword = 'كلمةالسرالمشفرة'.repeat(5);
      expect(new TextEncoder().encode(multiBytePassword).length).toBeGreaterThan(72);
      const multiByteResult = registerSchema.safeParse({
        email: 'user@example.com',
        password: multiBytePassword,
      });
      expect(multiByteResult.success).toBe(false);
    });

    it('strips unauthorized mass-assignment fields', () => {
      const result = registerSchema.safeParse({
        email: 'user@example.com',
        password: 'securepassword123',
        isAdmin: true,
        role: 'SUPERADMIN',
        userId: '11111111-1111-4111-a111-111111111111',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect((result.data as Record<string, unknown>).isAdmin).toBeUndefined();
        expect((result.data as Record<string, unknown>).role).toBeUndefined();
        expect((result.data as Record<string, unknown>).userId).toBeUndefined();
      }
    });
  });

  describe('loginSchema', () => {
    it('accepts valid login input', () => {
      const result = loginSchema.safeParse({
        email: 'user@example.com',
        password: 'securepassword123',
      });
      expect(result.success).toBe(true);
    });

    it('rejects passwords exceeding bcrypt 72 UTF-8 bytes limit', () => {
      const result = loginSchema.safeParse({
        email: 'user@example.com',
        password: 'x'.repeat(75),
      });
      expect(result.success).toBe(false);
    });

    it('rejects missing password', () => {
      const result = loginSchema.safeParse({
        email: 'user@example.com',
        password: '',
      });
      expect(result.success).toBe(false);
    });
  });
});
