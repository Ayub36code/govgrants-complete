// src/finance/finance.controller.ts
import {
  Controller, Get, Post, Body, Param, Query, UseGuards, Request,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { FinanceService } from './finance.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { IsNumber, IsString, Min, IsUUID, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class DisburseDto {
  @ApiProperty()
  @IsUUID()
  walletId: string;

  @ApiProperty()
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiProperty()
  @IsString()
  description: string;
}

class GeneratePRNDto {
  @ApiProperty()
  @IsUUID()
  walletId: string;

  @ApiProperty()
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiProperty()
  @IsString()
  purpose: string;
}

@ApiTags('Finance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'finance', version: '1' })
export class FinanceController {
  constructor(private financeService: FinanceService) {}

  @Post('disburse')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'FINANCIAL_OFFICER')
  @ApiOperation({ summary: 'Disburse funds to a group wallet' })
  disburse(@Body() dto: DisburseDto, @Request() req: any) {
    return this.financeService.disburse(dto.walletId, dto.amount, dto.description, req.user.id);
  }

  @Get('summary')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'FINANCIAL_OFFICER', 'AUDITOR')
  @ApiOperation({ summary: 'Get overall financial summary' })
  getSummary() {
    return this.financeService.getFinancialSummary();
  }

  @Get('wallets/:id')
  @ApiOperation({ summary: 'Get wallet details' })
  getWallet(@Param('id') id: string) {
    return this.financeService.getWallet(id);
  }

  @Get('wallets/:id/transactions')
  @ApiOperation({ summary: 'Get wallet transaction history' })
  getTransactions(@Param('id') id: string, @Query() query: PaginationDto) {
    return this.financeService.getTransactions(id, query);
  }

  @Get('groups/:groupId/wallets')
  @ApiOperation({ summary: 'Get all wallets for a group' })
  getGroupWallets(@Param('groupId') groupId: string) {
    return this.financeService.getGroupWallets(groupId);
  }

  @Get('groups/:groupId/ledger')
  @ApiOperation({ summary: 'Get full financial ledger for a group' })
  getLedger(@Param('groupId') groupId: string, @Query() query: PaginationDto) {
    return this.financeService.getLedger(groupId, query);
  }

  @Get('groups/:groupId/budget-analysis')
  @ApiOperation({ summary: 'Budget vs actual spending analysis' })
  getBudgetAnalysis(@Param('groupId') groupId: string) {
    return this.financeService.getBudgetVsActual(groupId);
  }

  @Post('prn')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'FINANCIAL_OFFICER')
  @ApiOperation({ summary: 'Generate a Payment Reference Number (PRN)' })
  generatePRN(@Body() dto: GeneratePRNDto) {
    return this.financeService.generatePRN(dto.walletId, dto.amount, dto.purpose);
  }

  @Get('prn/:prn')
  @ApiOperation({ summary: 'Look up a PRN record' })
  getPRN(@Param('prn') prn: string) {
    return this.financeService.getPRN(prn);
  }
}
