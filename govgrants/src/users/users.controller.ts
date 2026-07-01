// src/users/users.controller.ts
import {
  Controller, Get, Post, Patch, Delete, Body,
  Param, Query, UseGuards, Request,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { RoleName } from '@prisma/client';
import { IsString, IsEnum, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class AssignRoleDto {
  @ApiProperty({ enum: RoleName })
  @IsEnum(RoleName)
  role: RoleName;
}

class ActionReasonDto {
  @ApiProperty()
  @IsString()
  reason: string;
}

class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  currentPassword: string;

  @ApiProperty()
  @IsString()
  newPassword: string;
}

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER', 'AUDITOR')
  @ApiOperation({ summary: 'List all users' })
  findAll(
    @Query() query: PaginationDto,
    @Query('status') status?: string,
    @Query('districtId') districtId?: string,
  ) {
    return this.usersService.findAll({ ...query, status, districtId });
  }

  @Get('me/login-history')
  @ApiOperation({ summary: 'Get my login history' })
  myLoginHistory(@Request() req: any) {
    return this.usersService.getLoginHistory(req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a user by ID' })
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Post(':id/roles')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN')
  @ApiOperation({ summary: 'Assign a role to a user' })
  assignRole(@Param('id') id: string, @Body() dto: AssignRoleDto, @Request() req: any) {
    return this.usersService.assignRole(id, dto.role, req.user.id);
  }

  @Delete(':id/roles/:role')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN')
  @ApiOperation({ summary: 'Remove a role from a user' })
  removeRole(
    @Param('id') id: string,
    @Param('role') role: RoleName,
    @Request() req: any,
  ) {
    return this.usersService.removeRole(id, role, req.user.id);
  }

  @Patch(':id/suspend')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN')
  @ApiOperation({ summary: 'Suspend a user account' })
  suspend(@Param('id') id: string, @Body() dto: ActionReasonDto, @Request() req: any) {
    return this.usersService.suspend(id, dto.reason, req.user.id);
  }

  @Patch(':id/activate')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN')
  @ApiOperation({ summary: 'Activate a suspended user' })
  activate(@Param('id') id: string, @Request() req: any) {
    return this.usersService.activate(id, req.user.id);
  }

  @Patch(':id/blacklist')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN')
  @ApiOperation({ summary: 'Blacklist a user' })
  blacklist(@Param('id') id: string, @Body() dto: ActionReasonDto, @Request() req: any) {
    return this.usersService.blacklist(id, dto.reason, req.user.id);
  }

  @Patch('me/change-password')
  @ApiOperation({ summary: 'Change current user password' })
  changePassword(@Request() req: any, @Body() dto: ChangePasswordDto) {
    return this.usersService.changePassword(req.user.id, dto.currentPassword, dto.newPassword);
  }

  @Get(':id/login-history')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'AUDITOR')
  @ApiOperation({ summary: "Get user's login history" })
  loginHistory(@Param('id') id: string) {
    return this.usersService.getLoginHistory(id);
  }
}
