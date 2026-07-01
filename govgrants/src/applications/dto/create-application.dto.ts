// src/applications/dto/create-application.dto.ts
import {
  IsString, IsUUID, IsNumber, IsOptional, IsObject, IsInt, Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateApplicationDto {
  @ApiProperty()
  @IsUUID()
  grantId: string;

  @ApiProperty()
  @IsUUID()
  groupId: string;

  @ApiProperty({ example: 'Water Irrigation Project for 200 Farmers' })
  @IsString()
  proposalTitle: string;

  @ApiProperty()
  @IsString()
  proposalSummary: string;

  @ApiProperty({ example: 15000000 })
  @IsNumber()
  @Min(1)
  requestedAmount: number;

  @ApiProperty({ description: 'JSON budget breakdown by line items' })
  @IsObject()
  budgetBreakdown: any;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  expectedOutcomes?: string;

  @ApiPropertyOptional({ example: 200 })
  @IsOptional()
  @IsInt()
  @Min(1)
  targetBeneficiaries?: number;
}
