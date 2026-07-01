// prisma/seed.ts
import { PrismaClient, RoleName } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting seed...');

  // ── ROLES ──────────────────────────────────────────────────
  const roles = [
    { name: RoleName.SUPER_ADMIN,       description: 'Full system access',                    permissions: ['*'] },
    { name: RoleName.GOVERNMENT_ADMIN,  description: 'National government administrator',     permissions: ['manage:grants', 'manage:groups', 'manage:users', 'view:analytics'] },
    { name: RoleName.MINISTRY_OFFICER,  description: 'Ministry-level grant officer',          permissions: ['create:grants', 'approve:applications', 'view:analytics'] },
    { name: RoleName.DISTRICT_OFFICER,  description: 'District-level monitoring officer',     permissions: ['view:groups', 'approve:applications', 'view:projects'] },
    { name: RoleName.AUDITOR,           description: 'Read-only auditor with full visibility', permissions: ['view:*', 'read:audit'] },
    { name: RoleName.FINANCIAL_OFFICER, description: 'Financial disbursement officer',        permissions: ['disburse:funds', 'view:finance', 'manage:wallets'] },
    { name: RoleName.GROUP_LEADER,      description: 'Community group leader',                permissions: ['manage:group', 'submit:applications', 'initiate:withdrawals'] },
    { name: RoleName.GROUP_MEMBER,      description: 'Community group member',                permissions: ['view:group', 'approve:withdrawals', 'upload:evidence'] },
  ];

  for (const role of roles) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description, permissions: role.permissions },
      create: role,
    });
  }
  console.log(`✅ ${roles.length} roles seeded`);

  // ── REGIONS & DISTRICTS ────────────────────────────────────
  const regions = [
    { name: 'Central Region', code: 'CR', districts: [
      { name: 'Kampala', code: 'KLA' }, { name: 'Wakiso', code: 'WKS' },
      { name: 'Mukono', code: 'MKN' }, { name: 'Mpigi', code: 'MPI' },
    ]},
    { name: 'Northern Region', code: 'NR', districts: [
      { name: 'Gulu', code: 'GUL' }, { name: 'Lira', code: 'LRA' },
      { name: 'Arua', code: 'ARU' },
    ]},
    { name: 'Eastern Region', code: 'ER', districts: [
      { name: 'Jinja', code: 'JIN' }, { name: 'Mbale', code: 'MBA' },
      { name: 'Soroti', code: 'SRT' },
    ]},
    { name: 'Western Region', code: 'WR', districts: [
      { name: 'Mbarara', code: 'MBA2' }, { name: 'Fort Portal', code: 'FTP' },
      { name: 'Kabale', code: 'KBL' },
    ]},
  ];

  const districtMap: Record<string, string> = {};
  for (const region of regions) {
    const r = await prisma.region.upsert({
      where: { code: region.code },
      update: {},
      create: { name: region.name, code: region.code },
    });
    for (const d of region.districts) {
      const dist = await prisma.district.upsert({
        where: { code: d.code },
        update: {},
        create: { name: d.name, code: d.code, regionId: r.id },
      });
      districtMap[d.code] = dist.id;
    }
  }
  console.log('✅ Regions & districts seeded');

  // ── CATEGORIES ─────────────────────────────────────────────
  const categories = [
    { name: 'Women Groups',    code: 'WOMEN_GROUPS',    description: 'Groups primarily composed of women' },
    { name: 'Youth Groups',    code: 'YOUTH_GROUPS',    description: 'Groups for youth aged 18-35' },
    { name: 'Farmers Groups',  code: 'FARMERS_GROUPS',  description: 'Agricultural and farming groups' },
    { name: 'Teachers Groups', code: 'TEACHERS_GROUPS', description: 'Educator and teacher associations' },
    { name: 'Doctors Groups',  code: 'DOCTORS_GROUPS',  description: 'Healthcare professional groups' },
    { name: 'Engineers Groups',code: 'ENGINEERS_GROUPS',description: 'Technical and engineering groups' },
    { name: 'Elderly Groups',  code: 'ELDERLY_GROUPS',  description: 'Senior citizen support groups' },
    { name: 'PWD Groups',      code: 'PWD_GROUPS',      description: 'Persons with disability groups' },
    { name: 'Artisans Groups', code: 'ARTISANS_GROUPS', description: 'Craft and artisan groups' },
  ];

  const categoryMap: Record<string, string> = {};
  for (const cat of categories) {
    const c = await prisma.category.upsert({
      where: { code: cat.code },
      update: {},
      create: { ...cat, createdBy: 'system' },
    });
    categoryMap[cat.code] = c.id;
  }
  console.log(`✅ ${categories.length} categories seeded`);

  // ── USERS ──────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash('Admin@1234', 12);

  const superAdminRole = await prisma.role.findUnique({ where: { name: RoleName.SUPER_ADMIN } });
  const govAdminRole   = await prisma.role.findUnique({ where: { name: RoleName.GOVERNMENT_ADMIN } });
  const auditorRole    = await prisma.role.findUnique({ where: { name: RoleName.AUDITOR } });
  const finRole        = await prisma.role.findUnique({ where: { name: RoleName.FINANCIAL_OFFICER } });
  const leaderRole     = await prisma.role.findUnique({ where: { name: RoleName.GROUP_LEADER } });
  const memberRole     = await prisma.role.findUnique({ where: { name: RoleName.GROUP_MEMBER } });

  const users = [
    {
      email: 'superadmin@govgrants.ug',
      firstName: 'Super', lastName: 'Admin',
      phone: '+256700000001', nationalId: 'SA001',
      roleId: superAdminRole!.id, status: 'ACTIVE' as const, emailVerified: true,
    },
    {
      email: 'govadmin@govgrants.ug',
      firstName: 'Government', lastName: 'Administrator',
      phone: '+256700000002', nationalId: 'GA001',
      roleId: govAdminRole!.id, status: 'ACTIVE' as const, emailVerified: true,
    },
    {
      email: 'auditor@govgrants.ug',
      firstName: 'System', lastName: 'Auditor',
      phone: '+256700000003', nationalId: 'AU001',
      roleId: auditorRole!.id, status: 'ACTIVE' as const, emailVerified: true,
    },
    {
      email: 'finance@govgrants.ug',
      firstName: 'Finance', lastName: 'Officer',
      phone: '+256700000004', nationalId: 'FO001',
      roleId: finRole!.id, status: 'ACTIVE' as const, emailVerified: true,
    },
    {
      email: 'leader@example.ug',
      firstName: 'Jane', lastName: 'Nakato',
      phone: '+256700000005', nationalId: 'JN001',
      roleId: leaderRole!.id, status: 'ACTIVE' as const, emailVerified: true,
    },
    {
      email: 'member1@example.ug',
      firstName: 'Sarah', lastName: 'Namuli',
      phone: '+256700000006', nationalId: 'SN001',
      roleId: memberRole!.id, status: 'ACTIVE' as const, emailVerified: true,
    },
    {
      email: 'member2@example.ug',
      firstName: 'Grace', lastName: 'Akello',
      phone: '+256700000007', nationalId: 'GA002',
      roleId: memberRole!.id, status: 'ACTIVE' as const, emailVerified: true,
    },
  ];

  const userMap: Record<string, string> = {};
  for (const u of users) {
    const { roleId, ...userData } = u;
    const user = await prisma.user.upsert({
      where: { email: userData.email },
      update: {},
      create: {
        ...userData,
        passwordHash,
        roles: { create: [{ roleId }] },
      },
    });
    userMap[userData.email] = user.id;
  }
  console.log(`✅ ${users.length} users seeded`);

  // ── SAMPLE GROUP ───────────────────────────────────────────
  const group = await prisma.group.upsert({
    where: { name_categoryId: {
      name: 'Kampala Women Farmers',
      categoryId: categoryMap['WOMEN_GROUPS'],
    }},
    update: {},
    create: {
      name: 'Kampala Women Farmers',
      categoryId: categoryMap['WOMEN_GROUPS'],
      districtId: districtMap['KLA'],
      leaderId: userMap['leader@example.ug'],
      description: 'A cooperative of women farmers in Kampala working on food security',
      status: 'ACTIVE',
      verifiedAt: new Date(),
      verifiedBy: userMap['govadmin@govgrants.ug'],
    },
  });

  // Add members
  for (const email of ['leader@example.ug', 'member1@example.ug', 'member2@example.ug']) {
    const userId = userMap[email];
    await prisma.groupMember.upsert({
      where: { userId },
      update: {},
      create: { userId, groupId: group.id },
    });
  }

  // ── SAMPLE GRANT ───────────────────────────────────────────
  const grant = await prisma.grant.upsert({
    where: { id: 'seed-grant-001' },
    update: {},
    create: {
      id: 'seed-grant-001',
      title: 'Agricultural Empowerment Grant 2025',
      description: 'Grant to support smallholder farmers in improving food production and income generation across Uganda.',
      totalBudget: 500_000_000,
      minimumAmount: 1_000_000,
      maximumAmount: 50_000_000,
      status: 'OPEN',
      openDate: new Date(),
      closeDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      createdBy: userMap['govadmin@govgrants.ug'],
      districtId: districtMap['KLA'],
      eligibilityRules: {
        minMembers: 5,
        requiredDocuments: ['registration_certificate', 'id_copies'],
        targetCategories: ['WOMEN_GROUPS', 'FARMERS_GROUPS'],
      },
      categories: {
        create: [
          { categoryId: categoryMap['WOMEN_GROUPS'] },
          { categoryId: categoryMap['FARMERS_GROUPS'] },
        ],
      },
    },
  });

  console.log('✅ Sample grant seeded');
  console.log('\n🎉 Seed complete!\n');
  console.log('Default credentials (password: Admin@1234):');
  console.log('  superadmin@govgrants.ug  — Super Admin');
  console.log('  govadmin@govgrants.ug    — Government Admin');
  console.log('  auditor@govgrants.ug     — Auditor');
  console.log('  finance@govgrants.ug     — Financial Officer');
  console.log('  leader@example.ug        — Group Leader');
  console.log('  member1@example.ug       — Group Member');
  console.log('  member2@example.ug       — Group Member');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => await prisma.$disconnect());
