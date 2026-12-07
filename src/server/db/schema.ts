import { integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const characters = sqliteTable("characters", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  name: text("name").notNull().unique(),
  nickname: text("nickname"),
  originArchetype: text("origin_archetype").notNull(),
  avatarConfig: text("avatar_config").notNull(),
  level: integer("level").notNull().default(1),
  xp: integer("xp").notNull().default(0),
  unspentSkillPoints: integer("unspent_skill_points").notNull().default(0),
  reputation: integer("reputation").notNull().default(0),
  cash: integer("cash").notNull().default(500),
  bankCash: integer("bank_cash").notNull().default(0),
  health: integer("health").notNull().default(100),
  maxHealth: integer("max_health").notNull().default(100),
  energy: integer("energy").notNull().default(100),
  maxEnergy: integer("max_energy").notNull().default(100),
  heat: integer("heat").notNull().default(0),
  strength: integer("strength").notNull().default(5),
  dexterity: integer("dexterity").notNull().default(5),
  endurance: integer("endurance").notNull().default(5),
  intelligence: integer("intelligence").notNull().default(5),
  charisma: integer("charisma").notNull().default(5),
  streetSmarts: integer("street_smarts").notNull().default(5),
  status: text("status").notNull().default("active"),
  statusUntil: integer("status_until"),
  heatSyncedAt: integer("heat_synced_at").notNull().default(0),
  lastRestedAt: integer("last_rested_at"),
  lastNappedAt: integer("last_napped_at"),
  lastArrestedAt: integer("last_arrested_at"),
  arrestCount: integer("arrest_count").notNull().default(0),
  recoveryDiscountLevel: integer("recovery_discount_level").notNull().default(0),
  lastSyncedAt: integer("last_synced_at").notNull(),
  energySyncedAt: integer("energy_synced_at").notNull().default(0),
  lastRaidCheckAt: integer("last_raid_check_at").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

export const characterGear = sqliteTable(
  "character_gear",
  {
    characterId: text("character_id").notNull().references(() => characters.id, { onDelete: "cascade" }),
    slot: text("slot").notNull(),
    tier: integer("tier").notNull(),
  },
  (table) => [primaryKey({ columns: [table.characterId, table.slot] })],
);

export const chopShops = sqliteTable("chop_shops", {
  characterId: text("character_id").primaryKey().references(() => characters.id, { onDelete: "cascade" }),
  bayLevel: integer("bay_level").notNull().default(1),
  toolsLevel: integer("tools_level").notNull().default(1),
  securityLevel: integer("security_level").notNull().default(1),
  totalCarsChopped: integer("total_cars_chopped").notNull().default(0),
});

export const chopJobs = sqliteTable("chop_jobs", {
  id: text("id").primaryKey(),
  characterId: text("character_id").notNull().references(() => characters.id, { onDelete: "cascade" }),
  vehicleKey: text("vehicle_key").notNull(),
  status: text("status").notNull(),
  startedAt: integer("started_at").notNull(),
  completesAt: integer("completes_at").notNull(),
  estimatedPayout: integer("estimated_payout").notNull(),
  riskSnapshot: integer("risk_snapshot").notNull(),
});

export const inventoryItems = sqliteTable("inventory_items", {
  id: text("id").primaryKey(),
  characterId: text("character_id").notNull().references(() => characters.id, { onDelete: "cascade" }),
  itemKey: text("item_key").notNull(),
  category: text("category").notNull(),
  quantity: integer("quantity").notNull().default(1),
  isEquipped: integer("is_equipped").notNull().default(0),
});

export const characterProperties = sqliteTable(
  "character_properties",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id").notNull().references(() => characters.id, { onDelete: "cascade" }),
    propertyKey: text("property_key").notNull(),
    quantity: integer("quantity").notNull().default(1),
    upgradeLevel: integer("upgrade_level").notNull().default(1),
  },
  (table) => [uniqueIndex("character_property_unique").on(table.characterId, table.propertyKey)],
);

export const storyRecords = sqliteTable(
  "story_records",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id").notNull().references(() => characters.id, { onDelete: "cascade" }),
    eventKey: text("event_key").notNull(),
    choiceKey: text("choice_key").notNull(),
    outcomeSummary: text("outcome_summary").notNull(),
    resolvedAt: integer("resolved_at").notNull(),
  },
  (table) => [uniqueIndex("story_event_unique").on(table.characterId, table.eventKey)],
);

export const activityLogs = sqliteTable("activity_logs", {
  id: text("id").primaryKey(),
  characterId: text("character_id").notNull().references(() => characters.id, { onDelete: "cascade" }),
  category: text("category").notNull(),
  summary: text("summary").notNull(),
  cashDelta: integer("cash_delta").notNull().default(0),
  xpDelta: integer("xp_delta").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

export const characterCars = sqliteTable("character_cars", {
  id: text("id").primaryKey(),
  characterId: text("character_id").notNull().references(() => characters.id, { onDelete: "cascade" }),
  modelKey: text("model_key").notNull(),
  condition: integer("condition").notNull(),
  engine: integer("engine").notNull().default(0),
  tires: integer("tires").notNull().default(0),
  paint: integer("paint").notNull().default(0),
  armor: integer("armor").notNull().default(0),
  isActive: integer("is_active").notNull().default(0),
  acquiredAt: integer("acquired_at").notNull(),
});

export const cribs = sqliteTable("cribs", {
  characterId: text("character_id").primaryKey().references(() => characters.id, { onDelete: "cascade" }),
  level: integer("level").notNull().default(1),
  security: integer("security").notNull().default(0),
});

export const characterOgs = sqliteTable(
  "character_ogs",
  {
    id: text("id").primaryKey(),
    characterId: text("character_id").notNull().references(() => characters.id, { onDelete: "cascade" }),
    ogKey: text("og_key").notNull(),
    injuredUntil: integer("injured_until"),
    ogRank: integer("og_rank").notNull().default(1),
    hiredAt: integer("hired_at").notNull(),
  },
  (table) => [uniqueIndex("character_og_unique").on(table.characterId, table.ogKey)],
);

export const raidReports = sqliteTable("raid_reports", {
  id: text("id").primaryKey(),
  characterId: text("character_id").notNull().references(() => characters.id, { onDelete: "cascade" }),
  occurredAt: integer("occurred_at").notNull(),
  outcome: text("outcome").notNull(),
  cashLost: integer("cash_lost").notNull().default(0),
  carDamage: integer("car_damage").notNull().default(0),
  ogKey: text("og_key"),
  defense: integer("defense").notNull(),
  power: integer("power").notNull(),
  seen: integer("seen").notNull().default(0),
  ogDied: integer("og_died").notNull().default(0),
  playerDamage: integer("player_damage").notNull().default(0),
  playerDied: integer("player_died").notNull().default(0),
});

export const memorial = sqliteTable("memorial", {
  id: text("id").primaryKey(),
  characterId: text("character_id").notNull(),
  kind: text("kind").notNull(),
  name: text("name").notNull(),
  ogKey: text("og_key"),
  role: text("role"),
  level: integer("level"),
  cause: text("cause").notNull(),
  diedAt: integer("died_at").notNull(),
});
