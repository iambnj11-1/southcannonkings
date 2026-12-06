interface CharacterPortraitProps {
  name: string;
  nickname?: string | null;
  archetype: string;
  avatarConfig?: string | Record<string, unknown>;
  compact?: boolean;
}

export function CharacterPortrait({
  name,
  nickname,
  archetype,
  avatarConfig,
  compact = false,
}: CharacterPortraitProps) {
  let config: Record<string, unknown> = {};
  if (typeof avatarConfig === "string") {
    try {
      config = JSON.parse(avatarConfig);
    } catch {
      config = {};
    }
  } else if (avatarConfig) {
    config = avatarConfig;
  }

  const role = archetype === "mechanic"
    ? "Mechanic"
    : archetype === "strategist"
      ? "Strategist"
      : "Runner";

  return (
    <div className={compact ? "character-portrait compact" : "character-portrait"} data-archetype={archetype}>
      <div className="portrait-person" aria-hidden="true">
        <span className={`portrait-skin tone-${String(config.skinTone ?? "deep")}`} />
        <span className={`portrait-hair hair-${String(config.hairstyle ?? "fade")}`} />
        <span className={`portrait-shirt outfit-${String(config.outfit ?? "black-tee")}`} />
      </div>
      <div className="portrait-copy">
        <p className="eyebrow">{role}</p>
        <strong>{name}</strong>
        {nickname && <small>&ldquo;{nickname}&rdquo;</small>}
      </div>
    </div>
  );
}
