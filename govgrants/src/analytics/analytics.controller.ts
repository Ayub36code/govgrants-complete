// src/analytics/analytics.controller.ts
import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('Analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'analytics', version: '1' })
export class AnalyticsController {
  constructor(private analyticsService: AnalyticsService) {}

  @Get('dashboard')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER')
  @ApiOperation({ summary: 'System-wide dashboard' })
  getSystemDashboard() {
    return this.analyticsService.getSystemDashboard();
  }

  @Get('district/:districtId')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER')
  @ApiOperation({ summary: 'District performance dashboard' })
  getDistrictDashboard(@Param('districtId') districtId: string) {
    return this.analyticsService.getDistrictDashboard(districtId);
  }

  @Get('group-rankings')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER', 'AUDITOR')
  @ApiOperation({ summary: 'Group ranking leaderboard' })
  getGroupRankings(
    @Query('categoryId') categoryId?: string,
    @Query('districtId') districtId?: string,
    @Query('limit') limit?: number,
  ) {
    return this.analyticsService.getGroupRankings({ categoryId, districtId, limit });
  }

  @Get('grant-utilization')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'FINANCIAL_OFFICER', 'AUDITOR')
  @ApiOperation({ summary: 'Grant utilization report' })
  getGrantUtilization(@Query('grantId') grantId?: string) {
    return this.analyticsService.getGrantUtilizationReport(grantId);
  }

  @Get('fraud-report')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'AUDITOR')
  @ApiOperation({ summary: 'Fraud risk report' })
  getFraudReport() {
    return this.analyticsService.getFraudReport();
  }

  @Get('economic-impact')
  @Roles('SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER')
  @ApiOperation({ summary: 'Economic impact tracking by category' })
  getEconomicImpact() {
    return this.analyticsService.getEconomicImpact();
  }
}
