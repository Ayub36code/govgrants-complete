// src/categories/categories.controller.ts
import {
  Controller, Get, Post, Put, Patch, Delete,
  Body, Param, Query, UseGuards, Request,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';

@ApiTags('Categories')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'categories', version: '1' })
export class CategoriesController {
  constructor(private categoriesService: CategoriesService) {}

  @Post()
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER')
  @ApiOperation({ summary: 'Create a new group category' })
  create(@Body() dto: CreateCategoryDto, @Request() req: any) {
    return this.categoriesService.create(dto, req.user.id);
  }

  @Get()
  @ApiOperation({ summary: 'List all categories (paginated)' })
  findAll(@Query() query: PaginationDto & { parentId?: string; activeOnly?: boolean }) {
    return this.categoriesService.findAll(query);
  }

  @Get('tree')
  @ApiOperation({ summary: 'Get full category tree hierarchy' })
  findTree() {
    return this.categoriesService.findTree();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single category by ID' })
  findOne(@Param('id') id: string) {
    return this.categoriesService.findOne(id);
  }

  @Put(':id')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER')
  @ApiOperation({ summary: 'Update a category' })
  update(@Param('id') id: string, @Body() dto: UpdateCategoryDto, @Request() req: any) {
    return this.categoriesService.update(id, dto, req.user.id);
  }

  @Patch(':id/toggle-status')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER')
  @ApiOperation({ summary: 'Activate or deactivate a category' })
  toggleStatus(@Param('id') id: string, @Request() req: any) {
    return this.categoriesService.toggleStatus(id, req.user.id);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN')
  @ApiOperation({ summary: 'Soft-delete a category (only if no active groups)' })
  remove(@Param('id') id: string, @Request() req: any) {
    return this.categoriesService.remove(id, req.user.id);
  }
}
