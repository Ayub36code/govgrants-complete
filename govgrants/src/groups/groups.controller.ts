// src/groups/groups.controller.ts
import {
  Controller, Get, Post, Put, Patch, Delete,
  Body, Param, Query, UseGuards, Request,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { GroupsService } from './groups.service';
import { CreateGroupDto } from './dto/create-group.dto';
import { UpdateGroupDto } from './dto/update-group.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { IsString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

class MemberActionDto {
  @ApiProperty()
  @IsUUID()
  userId: string;
}

class ReasonDto {
  @ApiProperty()
  @IsString()
  reason: string;
}

@ApiTags('Groups')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'groups', version: '1' })
export class GroupsController {
  constructor(private groupsService: GroupsService) {}

  @Post()
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER')
  @ApiOperation({ summary: 'Create a new group' })
  create(@Body() dto: CreateGroupDto, @Request() req: any) {
    return this.groupsService.create(dto, req.user.id);
  }

  @Get()
  @ApiOperation({ summary: 'List all groups' })
  findAll(
    @Query() query: PaginationDto,
    @Query('categoryId') categoryId?: string,
    @Query('districtId') districtId?: string,
    @Query('status') status?: string,
  ) {
    return this.groupsService.findAll({ ...query, categoryId, districtId, status });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get group details' })
  findOne(@Param('id') id: string) {
    return this.groupsService.findOne(id);
  }

  @Put(':id')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'GROUP_LEADER')
  @ApiOperation({ summary: 'Update a group' })
  update(@Param('id') id: string, @Body() dto: UpdateGroupDto, @Request() req: any) {
    return this.groupsService.update(id, dto, req.user.id);
  }

  @Patch(':id/verify')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER')
  @ApiOperation({ summary: 'Verify and activate a group' })
  verify(@Param('id') id: string, @Request() req: any) {
    return this.groupsService.verify(id, req.user.id);
  }

  @Patch(':id/leader')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER')
  @ApiOperation({ summary: 'Assign group leader' })
  assignLeader(@Param('id') id: string, @Body() dto: MemberActionDto, @Request() req: any) {
    return this.groupsService.assignLeader(id, dto.userId, req.user.id);
  }

  @Post(':id/members')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER', 'GROUP_LEADER')
  @ApiOperation({ summary: 'Add a member to a group' })
  addMember(@Param('id') id: string, @Body() dto: MemberActionDto, @Request() req: any) {
    return this.groupsService.addMember(id, dto.userId, req.user.id);
  }

  @Delete(':id/members/:memberId')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'GROUP_LEADER')
  @ApiOperation({ summary: 'Remove a member from a group' })
  removeMember(
    @Param('id') id: string,
    @Param('memberId') memberId: string,
    @Body() dto: ReasonDto,
    @Request() req: any,
  ) {
    return this.groupsService.removeMember(id, memberId, dto.reason, req.user.id);
  }

  @Get(':id/member-history')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'AUDITOR', 'GROUP_LEADER')
  @ApiOperation({ summary: 'Get group member history' })
  getMemberHistory(@Param('id') id: string) {
    return this.groupsService.getMemberHistory(id);
  }

  @Patch(':id/suspend')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN')
  @ApiOperation({ summary: 'Suspend a group' })
  suspend(@Param('id') id: string, @Body() dto: ReasonDto, @Request() req: any) {
    return this.groupsService.suspend(id, dto.reason, req.user.id);
  }

  @Patch(':id/blacklist')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN')
  @ApiOperation({ summary: 'Blacklist a group' })
  blacklist(@Param('id') id: string, @Body() dto: ReasonDto, @Request() req: any) {
    return this.groupsService.blacklist(id, dto.reason, req.user.id);
  }

  @Get(':id/scores')
  @ApiOperation({ summary: 'Get group performance scores' })
  getScores(@Param('id') id: string) {
    return this.groupsService.getScores(id);
  }
}
