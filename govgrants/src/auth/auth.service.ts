// src/auth/auth.service.ts
import {
  Injectable, UnauthorizedException, BadRequestException,
  ForbiddenException, Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import * as bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { AuditAction } from '@prisma/client';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private config: ConfigService,
    private auditService: AuditService,
  ) {}

  async register(dto: RegisterDto, req?: any) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new BadRequestException('Email already registered');

    if (dto.phone) {
      const phoneExists = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
      if (phoneExists) throw new BadRequestException('Phone already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const memberRole = await this.prisma.role.findUnique({
      where: { name: 'GROUP_MEMBER' },
    });

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        phone: dto.phone,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        nationalId: dto.nationalId,
        roles: memberRole
          ? { create: [{ roleId: memberRole.id }] }
          : undefined,
      },
      include: { roles: { include: { role: true } } },
    });

    await this.auditService.log({
      userId: user.id,
      action: AuditAction.CREATE,
      entityType: 'User',
      entityId: user.id,
      newValues: { email: user.email, firstName: user.firstName },
      ipAddress: req?.ip,
    });

    return this.generateTokens(user);
  }

  async login(dto: LoginDto, req?: any) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: { roles: { include: { role: true } } },
    });

    const ipAddress = req?.ip;
    const userAgent = req?.headers?.['user-agent'];

    // Check blacklist
    if (user?.isBlacklisted) {
      await this.recordLoginAttempt(user?.id, false, 'BLACKLISTED', ipAddress, userAgent);
      throw new ForbiddenException('Account has been blacklisted');
    }

    // Check lock
    if (user?.lockedUntil && user.lockedUntil > new Date()) {
      throw new ForbiddenException(`Account locked until ${user.lockedUntil.toISOString()}`);
    }

    const passwordValid = user && await bcrypt.compare(dto.password, user.passwordHash);

    if (!user || !passwordValid) {
      if (user) {
        const failCount = user.failedLoginCount + 1;
        const lockData = failCount >= 5
          ? { lockedUntil: new Date(Date.now() + 30 * 60 * 1000) }
          : {};
        await this.prisma.user.update({
          where: { id: user.id },
          data: { failedLoginCount: failCount, ...lockData },
        });
        await this.recordLoginAttempt(user.id, false, 'INVALID_PASSWORD', ipAddress, userAgent);
      }
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status === 'SUSPENDED') {
      throw new ForbiddenException('Account is suspended');
    }

    // Reset fail count on success
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        lastLoginIp: ipAddress,
      },
    });

    await this.recordLoginAttempt(user.id, true, null, ipAddress, userAgent);

    await this.auditService.log({
      userId: user.id,
      action: AuditAction.LOGIN,
      entityType: 'User',
      entityId: user.id,
      ipAddress,
    });

    return this.generateTokens(user);
  }

  async refreshTokens(refreshToken: string) {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
      });

      const tokenHash = await bcrypt.hash(refreshToken, 1);
      const stored = await this.prisma.refreshToken.findFirst({
        where: { userId: payload.sub, revokedAt: null },
        include: { user: { include: { roles: { include: { role: true } } } } },
      });

      if (!stored || stored.expiresAt < new Date()) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      // Rotate: revoke old, issue new
      await this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      });

      return this.generateTokens(stored.user);
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    await this.auditService.log({
      userId,
      action: AuditAction.LOGOUT,
      entityType: 'User',
      entityId: userId,
    });
    return { message: 'Logged out successfully' };
  }

  async validateUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId, deletedAt: null },
      include: { roles: { include: { role: true } } },
    });
    if (!user || user.isBlacklisted || user.status === 'SUSPENDED') return null;
    return user;
  }

  private async generateTokens(user: any) {
    const roles = user.roles?.map((ur: any) => ur.role?.name) || [];
    const payload = { sub: user.id, email: user.email, roles };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, {
      secret: this.config.get('JWT_REFRESH_SECRET'),
      expiresIn: this.config.get('JWT_REFRESH_EXPIRES_IN', '7d'),
    });

    const tokenHash = await bcrypt.hash(refreshToken, 4);
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        roles,
      },
    };
  }

  private async recordLoginAttempt(
    userId: string,
    success: boolean,
    failReason: string | null,
    ipAddress?: string,
    userAgent?: string,
  ) {
    await this.prisma.loginHistory.create({
      data: { userId, success, failReason, ipAddress, userAgent },
    });
  }
}
