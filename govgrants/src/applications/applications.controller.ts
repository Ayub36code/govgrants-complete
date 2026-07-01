// src/applications/applications.controller.ts
import {
  Controller, Get, Post, Patch, Body, Param,
  Query, UseGuards, Request,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ApplicationsService } from './applications.service';
import { CreateApplicationDto } from './dto/create-application.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { IsString, IsNumber, Min, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

class ReviewDto {
  @ApiProperty({ minimum: 0, maximum: 100 })
  @IsNumber()
  @Min(0)
  @Max(100)
  score: number;

  @ApiProperty()
  @IsString()
  notes: string;
}

class RejectDto {
  @ApiProperty()
  @IsString()
  reason: string;
}

@ApiTags('Applications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'applications', version: '1' })
export class ApplicationsController {
  constructor(private applicationsService: ApplicationsService) {}

  @Post()
  @Roles('GROUP_LEADER')
  @ApiOperation({ summary: 'Submit a grant application (group leader only)' })
  create(@Body() dto: CreateApplicationDto, @Request() req: any) {
    return this.applicationsService.create(dto, req.user.id);
  }

  @Get()
  @ApiOperation({ summary: 'List grant applications' })
  findAll(
    @Query() query: PaginationDto,
    @Query('grantId') grantId?: string,
    @Query('groupId') groupId?: string,
    @Query('status') status?: string,
  ) {
    return this.applicationsService.findAll({ ...query, grantId, groupId, status });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get application details' })
  findOne(@Param('id') id: string) {
    return this.applicationsService.findOne(id);
  }

  @Patch(':id/submit')
  @Roles('GROUP_LEADER')
  @ApiOperation({ summary: 'Submit draft application for review' })
  submit(@Param('id') id: string, @Request() req: any) {
    return this.applicationsService.submit(id, req.user.id);
  }

  @Patch(':id/review')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER')
  @ApiOperation({ summary: 'Score and review an application' })
  review(@Param('id') id: string, @Body() dto: ReviewDto, @Request() req: any) {
    return this.applicationsService.review(id, dto, req.user.id);
  }

  @Patch(':id/approve')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER')
  @ApiOperation({ summary: 'Approve an application and create project + wallet' })
  approve(@Param('id') id: string, @Request() req: any) {
    return this.applicationsService.approve(id, req.user.id);
  }

  @Patch(':id/reject')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER')
  @ApiOperation({ summary: 'Reject an application' })
  reject(@Param('id') id: string, @Body() dto: RejectDto, @Request() req: any) {
    return this.applicationsService.reject(id, dto.reason, req.user.id);
  }
}
