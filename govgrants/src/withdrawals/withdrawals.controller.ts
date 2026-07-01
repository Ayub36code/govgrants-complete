// src/withdrawals/withdrawals.controller.ts
import {
  Controller, Get, Post, Patch, Body, Param,
  Query, UseGuards, Request,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { WithdrawalsService } from './withdrawals.service';
import { CreateWithdrawalDto } from './dto/create-withdrawal.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

class ApproveTokenDto {
  @ApiProperty({ description: 'Single-use encrypted approval token sent to member' })
  @IsString()
  token: string;
}

class RejectTokenDto {
  @ApiProperty()
  @IsString()
  token: string;

  @ApiProperty()
  @IsString()
  reason: string;
}

@ApiTags('Withdrawals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'withdrawals', version: '1' })
export class WithdrawalsController {
  constructor(private withdrawalsService: WithdrawalsService) {}

  @Post()
  @Roles('GROUP_LEADER')
  @ApiOperation({ summary: 'Create a withdrawal request (group leader only)' })
  create(@Body() dto: CreateWithdrawalDto, @Request() req: any) {
    return this.withdrawalsService.create(dto, req.user.id);
  }

  @Get()
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER', 'FINANCIAL_OFFICER', 'AUDITOR')
  @ApiOperation({ summary: 'List withdrawal requests' })
  findAll(
    @Query() query: PaginationDto,
    @Query('walletId') walletId?: string,
    @Query('groupId') groupId?: string,
    @Query('status') status?: string,
  ) {
    return this.withdrawalsService.findAll({ ...query, walletId, groupId, status });
  }

  @Get('my-approvals')
  @Roles('GROUP_MEMBER', 'GROUP_LEADER')
  @ApiOperation({ summary: 'Get my pending withdrawal approvals' })
  myApprovals(@Request() req: any) {
    return this.withdrawalsService.getMyPendingApprovals(req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get withdrawal request details' })
  findOne(@Param('id') id: string) {
    return this.withdrawalsService.findOne(id);
  }

  @Post('approve')
  @Roles('GROUP_MEMBER', 'GROUP_LEADER')
  @ApiOperation({ summary: 'Approve a withdrawal using your unique encrypted token' })
  approve(@Body() dto: ApproveTokenDto, @Request() req: any) {
    return this.withdrawalsService.approveByToken(dto.token, req.user.id, req.ip);
  }

  @Post('reject')
  @Roles('GROUP_MEMBER', 'GROUP_LEADER')
  @ApiOperation({ summary: 'Reject a withdrawal using your unique encrypted token' })
  reject(@Body() dto: RejectTokenDto, @Request() req: any) {
    return this.withdrawalsService.rejectByToken(dto.token, req.user.id, dto.reason, req.ip);
  }
}
