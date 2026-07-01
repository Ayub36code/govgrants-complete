// src/projects/projects.controller.ts
import {
  Controller, Get, Post, Patch, Body, Param,
  Query, UseGuards, Request,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ProjectsService } from './projects.service';
import { CreateMilestoneDto } from './dto/create-milestone.dto';
import { UpdateMilestoneDto } from './dto/update-milestone.dto';
import { UploadEvidenceDto } from './dto/upload-evidence.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { IsString, IsNumber, Min, Max, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class UpdateStatusDto {
  @ApiProperty()
  @IsString()
  status: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  expectedEndDate?: string;
}

class UpdateCompletionDto {
  @ApiProperty({ minimum: 0, maximum: 100 })
  @IsNumber()
  @Min(0)
  @Max(100)
  completionPct: number;
}

@ApiTags('Projects')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'projects', version: '1' })
export class ProjectsController {
  constructor(private projectsService: ProjectsService) {}

  @Get()
  @ApiOperation({ summary: 'List all projects with filters' })
  findAll(
    @Query() query: PaginationDto,
    @Query('status') status?: string,
    @Query('districtId') districtId?: string,
    @Query('categoryId') categoryId?: string,
  ) {
    return this.projectsService.findAll({ ...query, status, districtId, categoryId });
  }

  @Get('inactive')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER')
  @ApiOperation({ summary: 'Get inactive/stalled projects' })
  getInactive(@Query('days') days?: number) {
    return this.projectsService.getInactiveProjects(days);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get project details' })
  findOne(@Param('id') id: string) {
    return this.projectsService.findOne(id);
  }

  @Patch(':id/status')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER', 'GROUP_LEADER')
  @ApiOperation({ summary: 'Update project status' })
  updateStatus(@Param('id') id: string, @Body() dto: UpdateStatusDto, @Request() req: any) {
    return this.projectsService.updateStatus(id, dto.status, req.user.id, dto);
  }

  @Patch(':id/completion')
  @Roles('GROUP_LEADER', 'DISTRICT_OFFICER', 'MINISTRY_OFFICER')
  @ApiOperation({ summary: 'Update project completion percentage' })
  updateCompletion(@Param('id') id: string, @Body() dto: UpdateCompletionDto, @Request() req: any) {
    return this.projectsService.updateCompletion(id, dto.completionPct, req.user.id);
  }

  // ---- MILESTONES ----

  @Post(':id/milestones')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER', 'GROUP_LEADER')
  @ApiOperation({ summary: 'Create a milestone for a project' })
  createMilestone(@Param('id') id: string, @Body() dto: CreateMilestoneDto, @Request() req: any) {
    return this.projectsService.createMilestone(id, dto, req.user.id);
  }

  @Get(':id/milestones')
  @ApiOperation({ summary: 'List milestones for a project' })
  getMilestones(@Param('id') id: string) {
    return this.projectsService.getMilestones(id);
  }

  @Patch('milestones/:milestoneId')
  @Roles('GROUP_LEADER', 'DISTRICT_OFFICER', 'MINISTRY_OFFICER', 'GOVERNMENT_ADMIN')
  @ApiOperation({ summary: 'Update a milestone' })
  updateMilestone(
    @Param('milestoneId') milestoneId: string,
    @Body() dto: UpdateMilestoneDto,
    @Request() req: any,
  ) {
    return this.projectsService.updateMilestone(milestoneId, dto, req.user.id);
  }

  @Patch('milestones/:milestoneId/release-funding')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'FINANCIAL_OFFICER')
  @ApiOperation({ summary: 'Release funding for a completed milestone' })
  releaseFunding(@Param('milestoneId') milestoneId: string, @Request() req: any) {
    return this.projectsService.releaseMilestoneFunding(milestoneId, req.user.id);
  }

  // ---- EVIDENCE ----

  @Post(':id/evidence')
  @Roles('GROUP_LEADER', 'GROUP_MEMBER')
  @ApiOperation({ summary: 'Upload project evidence (photos, docs, GPS)' })
  uploadEvidence(@Param('id') id: string, @Body() dto: UploadEvidenceDto, @Request() req: any) {
    return this.projectsService.uploadEvidence(id, dto, req.user.id);
  }

  @Get(':id/evidence')
  @ApiOperation({ summary: 'Get evidence for a project' })
  getEvidence(
    @Param('id') id: string,
    @Query() query: PaginationDto,
    @Query('milestoneId') milestoneId?: string,
  ) {
    return this.projectsService.getEvidence(id, { ...query, milestoneId });
  }

  @Patch('evidence/:evidenceId/verify')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER', 'AUDITOR')
  @ApiOperation({ summary: 'Verify uploaded evidence' })
  verifyEvidence(@Param('evidenceId') evidenceId: string, @Request() req: any) {
    return this.projectsService.verifyEvidence(evidenceId, req.user.id);
  }
}
