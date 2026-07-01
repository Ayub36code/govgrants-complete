// src/auth/auth.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ConflictException, UnauthorizedException } from '@nestjs/common';

const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  role: { findUnique: jest.fn() },
  userRole: { create: jest.fn() },
  refreshToken: { create: jest.fn(), updateMany: jest.fn(), findFirst: jest.fn() },
  loginHistory: { create: jest.fn() },
};

const mockJwtService = {
  sign: jest.fn().mockReturnValue('mock-token'),
  verify: jest.fn(),
};

const mockConfig = { get: jest.fn((key: string) => {
  const vals: Record<string, any> = {
    JWT_SECRET: 'test-secret',
    JWT_REFRESH_SECRET: 'test-refresh',
    JWT_EXPIRES_IN: '15m',
    JWT_REFRESH_EXPIRES_IN: '7d',
    ENCRYPTION_KEY: 'test-encryption-key-32-chars-here',
  };
  return vals[key];
})};

const mockAudit = { log: jest.fn() };

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfig },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should throw if email already exists', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ id: '1', email: 'test@test.com' });
      await expect(
        service.register({ email: 'test@test.com', password: 'Test@1234', firstName: 'A', lastName: 'B' }),
      ).rejects.toThrow('Email already registered');
    });

    it('should create user and return tokens', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      mockPrisma.role.findUnique.mockResolvedValue({ id: 'role-1' });
      mockPrisma.user.create.mockResolvedValue({
        id: 'user-1', email: 'new@test.com', firstName: 'New', lastName: 'User',
        roles: [{ role: { name: 'GROUP_MEMBER' } }],
      });
      mockPrisma.refreshToken.create.mockResolvedValue({ id: 'rt-1' });

      const result = await service.register({
        email: 'new@test.com', password: 'Test@1234', firstName: 'New', lastName: 'User',
      });

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });
  });

  describe('login', () => {
    it('should throw UnauthorizedException for wrong password', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'test@test.com',
        passwordHash: '$2a$12$wronghash',
        isBlacklisted: false,
        lockedUntil: null,
        status: 'ACTIVE',
        failedLoginCount: 0,
        roles: [],
      });
      mockPrisma.user.update.mockResolvedValue({});
      mockPrisma.loginHistory.create.mockResolvedValue({});

      await expect(
        service.login({ email: 'test@test.com', password: 'Wrong@1234' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
