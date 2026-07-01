// src/withdrawals/dto/create-withdrawal.dto.ts
import { IsUUID, IsNumber, IsString, IsOptional, IsObject, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateWithdrawalDto {
  @ApiProperty({ description: 'Wallet ID to withdraw from' })
  @IsUUID()
  walletId: string;

  @ApiPropertyOptional({ description: 'Link to a project milestone' })
  @IsOptional()
  @IsUUID()
  milestoneId?: string;

  @ApiProperty({ example: 5000000 })
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiProperty({ example: 'Purchase of irrigation pipes for Phase 1' })
  @IsString()
  purpose: string;

  @ApiProperty({ description: 'Detailed budget breakdown JSON' })
  @IsObject()
  budgetBreakdown: any;
}
