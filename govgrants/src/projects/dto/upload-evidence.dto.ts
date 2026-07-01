// src/projects/dto/upload-evidence.dto.ts
import {
  IsString, IsOptional, IsNumber, IsUUID, IsEnum, IsDateString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DocumentType } from '@prisma/client';

export class UploadEvidenceDto {
  @ApiPropertyOptional({ description: 'Link to a specific milestone' })
  @IsOptional()
  @IsUUID()
  milestoneId?: string;

  @ApiProperty({ example: 'Irrigation pipes delivered' })
  @IsString()
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'URL of uploaded file (from storage service)' })
  @IsString()
  fileUrl: string;

  @ApiProperty({ example: 'image' })
  @IsString()
  fileType: string;

  @ApiProperty({ example: 2048000 })
  @IsNumber()
  fileSize: number;

  @ApiProperty({ example: 'image/jpeg' })
  @IsString()
  mimeType: string;

  @ApiPropertyOptional({ enum: DocumentType, default: 'EVIDENCE' })
  @IsOptional()
  @IsEnum(DocumentType)
  documentType?: DocumentType;

  @ApiPropertyOptional({ example: 0.3476 })
  @IsOptional()
  @IsNumber()
  latitude?: number;

  @ApiPropertyOptional({ example: 32.5825 })
  @IsOptional()
  @IsNumber()
  longitude?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ description: 'When the evidence was captured (ISO date)' })
  @IsOptional()
  @IsDateString()
  capturedAt?: string;
}
