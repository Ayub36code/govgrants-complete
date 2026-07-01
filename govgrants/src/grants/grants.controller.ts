// src/grants/grants.controller.ts
import {
  Controller, Get, Post, Put, Patch, Body,
  Param, Query, UseGuards, Request,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { GrantsService } from './grants.service';
import { CreateGrantDto } from './dto/create-grant.dto';
import { UpdateGrantDto } from './dto/update-grant.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';

@ApiTags('Grants')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'grants', version: '1' })
export class GrantsController {
  constructor(private grantsService: GrantsService) {}

  @Post()
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER')
  @ApiOperation({ summary: 'Create a new grant program' })
  create(@Body() dto: CreateGrantDto, @Request() req: any) {
    return this.grantsService.create(dto, req.user.id);
  }

  @Get()
  @ApiOperation({ summary: 'List all grants' })
  findAll(
    @Query() query: PaginationDto,
    @Query('status') status?: string,
    @Query('districtId') districtId?: string,
    @Query('categoryId') categoryId?: string,
  ) {
    return this.grantsService.findAll({ ...query, status, districtId, categoryId });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get grant details' })
  findOne(@Param('id') id: string) {
    return this.grantsService.findOne(id);
  }

  @Put(':id')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER')
  @ApiOperation({ summary: 'Update a grant' })
  update(@Param('id') id: string, @Body() dto: UpdateGrantDto, @Request() req: any) {
    return this.grantsService.update(id, dto, req.user.id);
  }

  @Patch(':id/publish')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER')
  @ApiOperation({ summary: 'Publish a grant (make it open for applications)' })
  publish(@Param('id') id: string, @Request() req: any) {
    return this.grantsService.publish(id, req.user.id);
  }

  @Patch(':id/close')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER')
  @ApiOperation({ summary: 'Close applications for a grant' })
  close(@Param('id') id: string, @Request() req: any) {
    return this.grantsService.close(id, req.user.id);
  }

  @Patch(':id/cancel')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN')
  @ApiOperation({ summary: 'Cancel a grant' })
  cancel(@Param('id') id: string, @Request() req: any) {
    return this.grantsService.cancel(id, req.user.id);
  }

  @Get(':id/stats')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'FINANCIAL_OFFICER', 'AUDITOR')
  @ApiOperation({ summary: 'Get grant statistics' })
  getStats(@Param('id') id: string) {
    return this.grantsService.getStats(id);
  }
}
