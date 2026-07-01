// src/fraud/fraud.controller.ts
import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { FraudService } from './fraud.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { IsString, IsBoolean, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';

class ResolveDto {
  @ApiProperty()
  @IsString()
  resolution: string;
}

class BlacklistIPDto {
  @ApiProperty()
  @IsString()
  ipAddress: string;

  @ApiProperty()
  @IsString()
  reason: string;
}

@ApiTags('Fraud Detection')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'fraud', version: '1' })
export class FraudController {
  constructor(private fraudService: FraudService) {}

  @Get('flags')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'AUDITOR')
  @ApiOperation({ summary: 'Get all fraud flags' })
  getFlags(
    @Query('groupId') groupId?: string,
    @Query('userId') userId?: string,
    @Query('isActive') isActive?: boolean,
  ) {
    return this.fraudService.getFraudFlags({
      groupId,
      userId,
      isActive: isActive !== undefined ? isActive : undefined,
    });
  }

  @Post('check/group/:groupId')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'AUDITOR')
  @ApiOperation({ summary: 'Run fraud check on a group' })
  checkGroup(@Param('groupId') groupId: string) {
    return this.fraudService.checkGroup(groupId);
  }

  @Post('check/user/:userId')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'AUDITOR')
  @ApiOperation({ summary: 'Run fraud check on a user' })
  checkUser(@Param('userId') userId: string) {
    return this.fraudService.checkUser(userId);
  }

  @Post('check/withdrawal/:withdrawalId')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'FINANCIAL_OFFICER', 'AUDITOR')
  @ApiOperation({ summary: 'Run fraud check on a withdrawal request' })
  checkWithdrawal(@Param('withdrawalId') withdrawalId: string) {
    return this.fraudService.checkWithdrawal(withdrawalId);
  }

  @Patch('flags/:id/resolve')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'AUDITOR')
  @ApiOperation({ summary: 'Resolve a fraud flag' })
  resolveFlag(
    @Param('id') id: string,
    @Body() dto: ResolveDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.fraudService.resolveFraudFlag(id, userId, dto.resolution);
  }

  @Post('blacklist/ip')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN')
  @ApiOperation({ summary: 'Blacklist an IP address' })
  blacklistIP(@Body() dto: BlacklistIPDto, @CurrentUser('id') userId: string) {
    return this.fraudService.blacklistIP(dto.ipAddress, dto.reason, userId);
  }
}
