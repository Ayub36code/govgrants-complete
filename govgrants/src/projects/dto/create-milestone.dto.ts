// src/projects/dto/create-milestone.dto.ts
import { IsString, IsOptional, IsNumber, IsInt, IsDateString, IsObject, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateMilestoneDto {
  @ApiProperty({ example: 'Phase 1 - Site Preparation' })
  @IsString()
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  sequenceNo?: number;

  @ApiProperty({ example: 5000000 })
  @IsNumber()
  @Min(0)
  budgetAllocation: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({ description: 'JSON conditions that must be met before funding release' })
  @IsOptional()
  @IsObject()
  conditions?: any;
}
