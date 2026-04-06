import { prisma } from '@/lib/prisma';

// ============================================================================
// Odoo-inspired module system for SOLARIF
// Each customer customization (agents, knowledge packs, projects, workflows)
// is tracked as a PlatformModule with versioning, rollback, and inheritance.
// Based on Odoo's ir_module_module state machine and _inherit pattern.
// ============================================================================

type ModuleCategory = 'agents' | 'knowledge' | 'projects' | 'workflows' | 'custom';
type ModuleState = 'uninstalled' | 'to_install' | 'installed' | 'to_upgrade' | 'to_remove';

/**
 * Create a new module from an agent, knowledge set, or project.
 * Returns the module id.
 */
export async function createModule(params: {
  name: string;
  displayName: string;
  userId: string;
  category: ModuleCategory | string;
  description?: string;
  entityType?: string;
  entityIds?: string[];
  templateId?: string;
  manifest?: Record<string, unknown>;
}): Promise<string> {
  try {
    const mod = await prisma.platformModule.create({
      data: {
        name: params.name,
        displayName: params.displayName,
        userId: params.userId,
        category: params.category,
        description: params.description || '',
        entityType: params.entityType || null,
        entityIds: JSON.stringify(params.entityIds || []),
        templateId: params.templateId || null,
        manifest: JSON.stringify(params.manifest || {}),
        state: 'installed',
        isTemplate: false,
      },
    });

    // Create initial version snapshot
    await prisma.moduleVersion.create({
      data: {
        moduleId: mod.id,
        version: '1.0.0',
        changelog: 'Eerste versie',
        manifest: JSON.stringify(params.manifest || {}),
        dataSnapshot: JSON.stringify({ entityIds: params.entityIds || [] }),
      },
    });

    return mod.id;
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Module aanmaken mislukt: ${msg}`);
  }
}

/**
 * Install a module template — creates a customer's copy with the Odoo _inherit pattern.
 * The new module links back to the template via parentId.
 * Returns the new module id (customer's copy).
 */
export async function installTemplate(
  templateId: string,
  userId: string
): Promise<string> {
  const template = await prisma.platformModule.findUnique({
    where: { id: templateId },
  });

  if (!template) {
    throw new Error(`Template niet gevonden: ${templateId}`);
  }

  if (!template.isTemplate) {
    throw new Error(`Module ${template.name} is geen template`);
  }

  // Check if user already has this template installed
  const existing = await prisma.platformModule.findFirst({
    where: { parentId: templateId, userId, state: { not: 'to_remove' } },
  });

  if (existing) {
    throw new Error(`Template ${template.displayName} is al geinstalleerd`);
  }

  const customerModule = await prisma.platformModule.create({
    data: {
      name: `${template.name}-${userId.slice(0, 8)}`,
      displayName: template.displayName,
      userId,
      category: template.category,
      description: template.description,
      entityType: template.entityType,
      entityIds: template.entityIds, // start with same entities
      manifest: template.manifest,
      state: 'installed',
      isTemplate: false,
      parentId: templateId,
      templateId: templateId,
      version: template.version,
    },
  });

  // Create initial version from template
  await prisma.moduleVersion.create({
    data: {
      moduleId: customerModule.id,
      version: template.version,
      changelog: `Geinstalleerd vanuit template: ${template.displayName}`,
      manifest: template.manifest,
      dataSnapshot: JSON.stringify({ entityIds: JSON.parse(template.entityIds) }),
    },
  });

  return customerModule.id;
}

/**
 * Upgrade a module to a new version.
 * Creates a ModuleVersion snapshot of current state first (for rollback),
 * then applies the changes.
 */
export async function upgradeModule(
  moduleId: string,
  changes: {
    version: string;
    changelog: string;
    manifest?: Record<string, unknown>;
    entityIds?: string[];
  }
): Promise<void> {
  const mod = await prisma.platformModule.findUnique({
    where: { id: moduleId },
  });

  if (!mod) {
    throw new Error(`Module niet gevonden: ${moduleId}`);
  }

  if (mod.state === 'to_remove' || mod.state === 'uninstalled') {
    throw new Error(`Module ${mod.displayName} kan niet geupgrade worden (state: ${mod.state})`);
  }

  // Snapshot current state as a version (for rollback)
  const existingVersion = await prisma.moduleVersion.findUnique({
    where: { moduleId_version: { moduleId, version: mod.version } },
  });

  if (!existingVersion) {
    await prisma.moduleVersion.create({
      data: {
        moduleId,
        version: mod.version,
        changelog: 'Auto-snapshot voor upgrade',
        manifest: mod.manifest,
        dataSnapshot: JSON.stringify({ entityIds: JSON.parse(mod.entityIds) }),
      },
    });
  }

  // Create new version record
  const newManifest = changes.manifest
    ? JSON.stringify(changes.manifest)
    : mod.manifest;
  const newEntityIds = changes.entityIds
    ? JSON.stringify(changes.entityIds)
    : mod.entityIds;

  await prisma.moduleVersion.create({
    data: {
      moduleId,
      version: changes.version,
      changelog: changes.changelog,
      manifest: newManifest,
      dataSnapshot: JSON.stringify({ entityIds: JSON.parse(newEntityIds) }),
    },
  });

  // Update module to new version
  await prisma.platformModule.update({
    where: { id: moduleId },
    data: {
      version: changes.version,
      manifest: newManifest,
      entityIds: newEntityIds,
      state: 'installed',
    },
  });
}

/**
 * Rollback a module to a previous version.
 * Reads the target ModuleVersion's dataSnapshot and restores entity states.
 */
export async function rollbackModule(
  moduleId: string,
  targetVersion: string,
  userId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const mod = await prisma.platformModule.findUnique({
      where: { id: moduleId },
    });

    if (!mod) {
      return { success: false, error: 'Module niet gevonden' };
    }

    if (mod.userId !== userId) {
      return { success: false, error: 'Geen rechten om deze module terug te draaien' };
    }

    const targetVersionRecord = await prisma.moduleVersion.findUnique({
      where: { moduleId_version: { moduleId, version: targetVersion } },
    });

    if (!targetVersionRecord) {
      return { success: false, error: `Versie ${targetVersion} niet gevonden` };
    }

    // Snapshot current state before rollback
    await prisma.moduleVersion.upsert({
      where: { moduleId_version: { moduleId, version: mod.version } },
      create: {
        moduleId,
        version: mod.version,
        changelog: `Auto-snapshot voor rollback naar ${targetVersion}`,
        manifest: mod.manifest,
        dataSnapshot: JSON.stringify({ entityIds: JSON.parse(mod.entityIds) }),
      },
      update: {
        // Don't overwrite if it already exists
      },
    });

    // Restore module to target version state
    const snapshot = JSON.parse(targetVersionRecord.dataSnapshot) as {
      entityIds?: string[];
    };

    await prisma.platformModule.update({
      where: { id: moduleId },
      data: {
        version: targetVersion,
        manifest: targetVersionRecord.manifest,
        entityIds: snapshot.entityIds
          ? JSON.stringify(snapshot.entityIds)
          : mod.entityIds,
        state: 'installed',
      },
    });

    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: `Rollback mislukt: ${msg}` };
  }
}

/**
 * List all modules for a user.
 */
export async function listModules(
  userId: string,
  options?: { category?: string; state?: ModuleState | string }
): Promise<Array<{
  id: string;
  name: string;
  displayName: string;
  version: string;
  state: string;
  category: string;
  isTemplate: boolean;
  parentId: string | null;
  entityCount: number;
  updatedAt: Date;
}>> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: Record<string, any> = { userId };
  if (options?.category) where.category = options.category;
  if (options?.state) where.state = options.state;

  const modules = await prisma.platformModule.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      name: true,
      displayName: true,
      version: true,
      state: true,
      category: true,
      isTemplate: true,
      parentId: true,
      entityIds: true,
      updatedAt: true,
    },
  });

  return modules.map((mod) => {
    let entityCount = 0;
    try {
      const ids = JSON.parse(mod.entityIds) as string[];
      entityCount = ids.length;
    } catch {
      // malformed JSON — treat as 0
    }

    return {
      id: mod.id,
      name: mod.name,
      displayName: mod.displayName,
      version: mod.version,
      state: mod.state,
      category: mod.category,
      isTemplate: mod.isTemplate,
      parentId: mod.parentId,
      entityCount,
      updatedAt: mod.updatedAt,
    };
  });
}

/**
 * Get a module with all its versions.
 */
export async function getModuleWithVersions(moduleId: string): Promise<{
  id: string;
  name: string;
  displayName: string;
  version: string;
  description: string;
  category: string;
  state: string;
  manifest: Record<string, unknown>;
  entityType: string | null;
  entityIds: string[];
  isTemplate: boolean;
  parentId: string | null;
  templateId: string | null;
  installedAt: Date;
  updatedAt: Date;
  versions: Array<{
    id: string;
    version: string;
    changelog: string;
    migrationType: string;
    createdAt: Date;
  }>;
} | null> {
  const mod = await prisma.platformModule.findUnique({
    where: { id: moduleId },
    include: {
      versions: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          version: true,
          changelog: true,
          migrationType: true,
          createdAt: true,
        },
      },
    },
  });

  if (!mod) return null;

  let manifest: Record<string, unknown> = {};
  try {
    manifest = JSON.parse(mod.manifest) as Record<string, unknown>;
  } catch {
    // malformed JSON — return empty object
  }

  let entityIds: string[] = [];
  try {
    entityIds = JSON.parse(mod.entityIds) as string[];
  } catch {
    // malformed JSON — return empty array
  }

  return {
    id: mod.id,
    name: mod.name,
    displayName: mod.displayName,
    version: mod.version,
    description: mod.description,
    category: mod.category,
    state: mod.state,
    manifest,
    entityType: mod.entityType,
    entityIds,
    isTemplate: mod.isTemplate,
    parentId: mod.parentId,
    templateId: mod.templateId,
    installedAt: mod.installedAt,
    updatedAt: mod.updatedAt,
    versions: mod.versions,
  };
}

/**
 * Uninstall a module — marks as "to_remove".
 * Does NOT delete the record (Odoo pattern: soft state transition).
 * A background process or explicit purge can delete "to_remove" modules later.
 */
export async function uninstallModule(
  moduleId: string,
  userId: string
): Promise<void> {
  const mod = await prisma.platformModule.findUnique({
    where: { id: moduleId },
  });

  if (!mod) {
    throw new Error('Module niet gevonden');
  }

  if (mod.userId !== userId) {
    throw new Error('Geen rechten om deze module te verwijderen');
  }

  if (mod.isTemplate) {
    throw new Error('Basis templates kunnen niet verwijderd worden');
  }

  // Check for children that depend on this module
  const children = await prisma.platformModule.findMany({
    where: { parentId: moduleId, state: { not: 'to_remove' } },
  });

  if (children.length > 0) {
    const names = children.map((c) => c.displayName).join(', ');
    throw new Error(`Kan niet verwijderen: modules hangen af van deze module: ${names}`);
  }

  await prisma.platformModule.update({
    where: { id: moduleId },
    data: { state: 'to_remove' },
  });
}

/**
 * Create base templates that ship with every new customer container.
 * These are isTemplate=true and form the foundation that customer
 * customizations (isTemplate=false) inherit from via the _inherit pattern.
 *
 * This function is idempotent — skips templates that already exist.
 */
export async function seedBaseTemplates(userId: string): Promise<void> {
  const templates: Array<{
    name: string;
    displayName: string;
    category: string;
    description: string;
    entityType: string | null;
    manifest: Record<string, unknown>;
  }> = [
    {
      name: 'base-agents',
      displayName: 'Standaard AI Agents',
      category: 'agents',
      description: 'De basis agents die bij elke workspace worden meegeleverd: CTO, Product Owner, en specialisten.',
      entityType: 'Agent',
      manifest: {
        depends: [],
        description: 'Standaard agent configuratie voor MKB workspaces',
        data: ['agents/cto.json', 'agents/product-owner.json'],
        permissions: { execute: true, configure: true },
      },
    },
    {
      name: 'base-knowledge',
      displayName: 'Standaard Kennisbank',
      category: 'knowledge',
      description: 'Starter kennisbank documenten: handleidingen, templates, en best practices.',
      entityType: 'KnowledgeFile',
      manifest: {
        depends: [],
        description: 'Universele kennisbank documenten voor elk bedrijf',
        data: ['knowledge/handleidingen/', 'knowledge/templates/'],
        permissions: { read: true, write: true },
      },
    },
    {
      name: 'base-projects',
      displayName: 'Standaard Projectstructuur',
      category: 'projects',
      description: 'Standaard afdelingen en project templates voor MKB organisaties.',
      entityType: 'Project',
      manifest: {
        depends: [],
        description: 'Basis afdelingsstructuur en project templates',
        data: ['projects/default-departments.json'],
        permissions: { read: true, write: true, manage: true },
      },
    },
  ];

  for (const tpl of templates) {
    const existing = await prisma.platformModule.findUnique({
      where: { name: tpl.name },
    });

    if (existing) continue; // Idempotent — skip if already exists

    const mod = await prisma.platformModule.create({
      data: {
        name: tpl.name,
        displayName: tpl.displayName,
        category: tpl.category,
        description: tpl.description,
        entityType: tpl.entityType,
        manifest: JSON.stringify(tpl.manifest),
        state: 'installed',
        isTemplate: true,
        userId,
      },
    });

    // Create v1.0.0 version record
    await prisma.moduleVersion.create({
      data: {
        moduleId: mod.id,
        version: '1.0.0',
        changelog: 'Initieel base template',
        manifest: JSON.stringify(tpl.manifest),
        dataSnapshot: JSON.stringify({ entityIds: [] }),
      },
    });
  }
}
