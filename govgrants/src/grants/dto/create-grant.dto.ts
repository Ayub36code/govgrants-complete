// src/grants/dto/create-grant.dto.ts
import {
  IsString, IsOptional, IsNumber, IsDateString,
  IsArray, IsUUID, IsObject, Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateGrantDto {
  @ApiProperty({ example: 'Agricultural Development Grant 2025' })
  @IsString()
  title: string;

  @ApiProperty()
  @IsString()
  description: string;

  @ApiProperty({ example: 500000000 })
  @IsNumber()
  @Min(0)
  totalBudget: number;

  @ApiPropertyOptional({ example: 1000000 })
  @IsOptional()
  @IsNumber()
  minimumAmount?: number;

  @ApiPropertyOptional({ example: 50000000 })
  @IsOptional()
  @IsNumber()
  maximumAmount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  openDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  closeDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  districtId?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  categoryIds?: string[];

  @ApiPropertyOptional({ description: 'JSON eligibility rules' })
  @IsOptional()
  @IsObject()
  eligibilityRules?: any;

  @ApiPropertyOptional({ description: 'JSON milestone release rules' })
  @IsOptional()
  @IsObject()
  milestoneRules?: any;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  metadata?: any;
}
