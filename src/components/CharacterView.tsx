import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Settings2,
  ShieldAlert,
  Sparkles,
  Swords,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { evaluateGearSwap } from "../lib/api";
import { fmtDps, fmtSignedDps, fmtSignedPct, rarityColor } from "../lib/format";
import type {
  ArmorRuneSpec,
  CharacterConfig,
  CharacterPreset,
  CharacterProfile,
  CharacterTotals,
  GearItem,
  GearSlot,
  GearSwapEvaluation,
  WeaponStats,
} from "../types/poe2";

const SLOT_ORDER: Array<{ slot: GearSlot; label: string }> = [
  { slot: "helmet", label: "Шлем" },
  { slot: "bodyArmour", label: "Доспех" },
  { slot: "gloves", label: "Перчатки" },
  { slot: "boots", label: "Ботинки" },
  { slot: "belt", label: "Пояс" },
  { slot: "amulet", label: "Амулет" },
  { slot: "ring1", label: "Кольцо 1" },
  { slot: "ring2", label: "Кольцо 2" },
  { slot: "offhand", label: "Щит / Фокус" },
];

export function slotLabelRu(slot: GearSlot): string {
  return SLOT_ORDER.find((s) => s.slot === slot)?.label ?? slot;
}

interface CharacterViewProps {
  presets: CharacterPreset[];
  activePresetId: string;
  onSelectPreset: (id: string) => void;
  onCreatePreset: (name: string) => void;
  onDuplicatePreset: () => void;
  onRenamePreset: (id: string, name: string) => void;
  onDeletePreset: (id: string) => void;
  profile: CharacterProfile;
  totals: CharacterTotals;
  armorRunes: ArmorRuneSpec[];
  activeWeapon: WeaponStats | null;
  equipCaptureMode: boolean;
  onToggleEquipCapture: () => void;
  candidate: GearItem | null;
  candidateSlot: GearSlot | null;
  onCandidateSlotChange: (slot: GearSlot) => void;
  onConfigChange: (config: CharacterConfig) => void;
  onEquipCandidate: (simulatedRunes: ArmorRuneSpec[]) => void;
  onClearCandidate: () => void;
  onPasteToSlot: (slot: GearSlot) => void;
  onClearSlot: (slot: GearSlot) => void;
  onInspectClipboard: () => void;
  onParseCandidateText: (text: string) => void;
  onOpenGearTrade: (item: GearItem) => void;
  onEvaluationChange?: (evalResult: GearSwapEvaluation | null) => void;
}

function summarizeItem(item: GearItem): string {
  const parts: string[] = [];
  if (item.armour > 0) parts.push(`${Math.round(item.armour)} Бр`);
  if (item.evasion > 0) parts.push(`${Math.round(item.evasion)} Укл`);
  if (item.energyShield > 0) parts.push(`${Math.round(item.energyShield)} ЭЩ`);
  if (item.life > 0) parts.push(`+${Math.round(item.life)} ХП`);
  if (item.fireRes > 0) parts.push(`${Math.round(item.fireRes)}% Ог`);
  if (item.coldRes > 0) parts.push(`${Math.round(item.coldRes)}% Хо`);
  if (item.lightningRes > 0) parts.push(`${Math.round(item.lightningRes)}% Мо`);
  if (item.chaosRes > 0) parts.push(`${Math.round(item.chaosRes)}% Ха`);
  if (item.movementSpeed > 0) parts.push(`+${Math.round(item.movementSpeed)}% ск.`);
  if (item.spirit > 0) parts.push(`+${Math.round(item.spirit)} дух`);
  if (item.mana > 0) parts.push(`+${Math.round(item.mana)} мана`);
  if (item.strength > 0 && item.dexterity === 0 && item.intelligence === 0) {
    parts.push(`+${Math.round(item.strength)} сил`);
  }
  if (item.dexterity > 0 && item.strength === 0 && item.intelligence === 0) {
    parts.push(`+${Math.round(item.dexterity)} ловк`);
  }
  if (item.intelligence > 0 && item.strength === 0 && item.dexterity === 0) {
    parts.push(`+${Math.round(item.intelligence)} инт`);
  }
  return parts.length > 0 ? parts.slice(0, 4).join(" · ") : item.baseType;
}

function fmtSignedInt(val: number, suffix = ""): string {
  const rounded = Math.round(val);
  if (rounded === 0) return `0${suffix}`;
  return `${rounded > 0 ? "+" : ""}${rounded}${suffix}`;
}

export function CharacterView({
  presets,
  activePresetId,
  onSelectPreset,
  onCreatePreset,
  onDuplicatePreset,
  onRenamePreset,
  onDeletePreset,
  profile,
  totals,
  armorRunes,
  activeWeapon,
  equipCaptureMode,
  onToggleEquipCapture,
  candidate,
  candidateSlot,
  onCandidateSlotChange,
  onConfigChange,
  onEquipCandidate,
  onClearCandidate,
  onPasteToSlot,
  onClearSlot,
  onInspectClipboard,
  onParseCandidateText,
  onOpenGearTrade,
  onEvaluationChange,
}: CharacterViewProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [evaluation, setEvaluation] = useState<GearSwapEvaluation | null>(null);
  const [simRunes, setSimRunes] = useState<ArmorRuneSpec[]>([]);
  const [creatingPreset, setCreatingPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState("");
  const [renamingPresetId, setRenamingPresetId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setConfirmDeleteId(null);
  }, [activePresetId]);

  const activeEquippedCount = Object.values(profile.slots).filter(Boolean).length;

  const startRenamePreset = (preset: CharacterPreset) => {
    setCreatingPreset(false);
    setRenamingPresetId(preset.id);
    setRenameDraft(preset.profile.config.name);
  };

  const submitCreatePreset = () => {
    const trimmed = newPresetName.trim();
    onCreatePreset(trimmed || `Персонаж ${presets.length + 1}`);
    setNewPresetName("");
    setCreatingPreset(false);
  };

  const submitRenamePreset = () => {
    const trimmed = renameDraft.trim();
    if (renamingPresetId && trimmed) {
      onRenamePreset(renamingPresetId, trimmed);
    }
    setRenamingPresetId(null);
  };

  const effectiveSlot = candidateSlot ?? candidate?.slot ?? "bodyArmour";

  // Сбрасываем примеренные руны при смене предмета-кандидата.
  useEffect(() => {
    if (!candidate || armorRunes.length === 0) {
      setSimRunes([]);
      return;
    }
    const empty = armorRunes.find((r) => r.id === "empty") ?? armorRunes[0];
    setSimRunes(Array.from({ length: Math.min(candidate.emptySockets, 3) }, () => empty));
  }, [candidate, armorRunes]);

  useEffect(() => {
    if (!candidate) {
      setEvaluation(null);
      onEvaluationChange?.(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const res = await evaluateGearSwap(profile, effectiveSlot, candidate, simRunes, activeWeapon);
      if (!cancelled) {
        setEvaluation(res);
        onEvaluationChange?.(res);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile, effectiveSlot, candidate, simRunes, activeWeapon, onEvaluationChange]);

  const gearSum = (key: "fireRes" | "coldRes" | "lightningRes" | "chaosRes") =>
    Object.values(profile.slots).reduce((acc, it) => acc + (it ? it[key] : 0), 0);

  const resPills = [
    {
      label: "Огонь",
      color: "var(--dmg-fire)",
      capped: totals.fireResCapped,
      uncapped: totals.fireResUncapped,
      gap: totals.fireGap,
      cap: profile.config.resCap,
      isChaos: false,
      gear: gearSum("fireRes"),
      base: profile.config.baseFireRes,
      penalty: profile.config.resPenalty,
    },
    {
      label: "Холод",
      color: "var(--dmg-cold)",
      capped: totals.coldResCapped,
      uncapped: totals.coldResUncapped,
      gap: totals.coldGap,
      cap: profile.config.resCap,
      isChaos: false,
      gear: gearSum("coldRes"),
      base: profile.config.baseColdRes,
      penalty: profile.config.resPenalty,
    },
    {
      label: "Молния",
      color: "var(--dmg-lightning)",
      capped: totals.lightningResCapped,
      uncapped: totals.lightningResUncapped,
      gap: totals.lightningGap,
      cap: profile.config.resCap,
      isChaos: false,
      gear: gearSum("lightningRes"),
      base: profile.config.baseLightningRes,
      penalty: profile.config.resPenalty,
    },
    {
      label: "Хаос",
      color: "var(--dmg-chaos)",
      capped: totals.chaosResCapped,
      uncapped: totals.chaosResUncapped,
      gap: totals.chaosGap,
      cap: profile.config.chaosCap,
      isChaos: true,
      gear: gearSum("chaosRes"),
      base: profile.config.baseChaosRes,
      penalty: 0,
    },
  ];

  const updateCfg = <K extends keyof CharacterConfig>(key: K, value: CharacterConfig[K]) => {
    onConfigChange({ ...profile.config, [key]: value });
  };

  const verdictMeta = (verdict: GearSwapEvaluation["verdict"]) => {
    switch (verdict) {
      case "upgrade":
        return { label: "Чистый апгрейд", cls: "up" };
      case "upgradeWithGaps":
        return { label: "Апгрейд с просадками", cls: "warn" };
      case "downgrade":
        return { label: "Хуже текущего", cls: "down" };
      default:
        return { label: "Примерно равно", cls: "flat" };
    }
  };

  const diffRows = evaluation
    ? [
        { label: "Здоровье (с вещей)", b: evaluation.before.life, a: evaluation.after.life, d: evaluation.delta.life, suffix: "" },
        { label: "Броня", b: evaluation.before.armour, a: evaluation.after.armour, d: evaluation.delta.armour, suffix: "" },
        { label: "Уклонение", b: evaluation.before.evasion, a: evaluation.after.evasion, d: evaluation.delta.evasion, suffix: "" },
        { label: "Энергощит", b: evaluation.before.energyShield, a: evaluation.after.energyShield, d: evaluation.delta.energyShield, suffix: "" },
        { label: "Дух", b: evaluation.before.spirit, a: evaluation.after.spirit, d: evaluation.delta.spirit, suffix: "" },
        { label: "Скорость бега", b: evaluation.before.movementSpeed, a: evaluation.after.movementSpeed, d: evaluation.delta.movementSpeed, suffix: "%" },
        { label: "Огонь", b: evaluation.before.fireResUncapped, a: evaluation.after.fireResUncapped, d: evaluation.delta.fireRes, suffix: "%" },
        { label: "Холод", b: evaluation.before.coldResUncapped, a: evaluation.after.coldResUncapped, d: evaluation.delta.coldRes, suffix: "%" },
        { label: "Молния", b: evaluation.before.lightningResUncapped, a: evaluation.after.lightningResUncapped, d: evaluation.delta.lightningRes, suffix: "%" },
        { label: "Хаос", b: evaluation.before.chaosResUncapped, a: evaluation.after.chaosResUncapped, d: evaluation.delta.chaosRes, suffix: "%" },
        { label: "Сила", b: evaluation.before.strength, a: evaluation.after.strength, d: evaluation.delta.strength, suffix: "" },
        { label: "Ловкость", b: evaluation.before.dexterity, a: evaluation.after.dexterity, d: evaluation.delta.dexterity, suffix: "" },
        { label: "Интеллект", b: evaluation.before.intelligence, a: evaluation.after.intelligence, d: evaluation.delta.intelligence, suffix: "" },
      ].filter((r) => Math.abs(r.d) > 0.05 || (r.b > 0 && ["Здоровье (с вещей)", "Огонь", "Холод", "Молния", "Хаос"].includes(r.label)))
    : [];

  return (
    <div className="char-wrap">
      {/* Панель пресетов персонажей */}
      <section className="preset-bar" aria-label="Пресеты персонажей">
        <div className="preset-pills" role="tablist" aria-label="Выбор персонажа">
          {presets.map((preset) => {
            const isActive = preset.id === activePresetId;
            const count = Object.values(preset.profile.slots).filter(Boolean).length;
            return (
              <button
                key={preset.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`preset-pill ${isActive ? "active" : ""}`}
                onClick={() => onSelectPreset(preset.id)}
                onDoubleClick={() => startRenamePreset(preset)}
                title={`${preset.profile.config.name} · надето ${count}/9 · штраф ${preset.profile.config.resPenalty}% · двойной клик — переименовать`}
              >
                <UserRound size={12} />
                <span className="preset-pill-name">{preset.profile.config.name}</span>
                <span className="preset-pill-count tabular">{count}/9</span>
              </button>
            );
          })}
          <button
            type="button"
            className={`btn btn-sm ${creatingPreset ? "btn-active" : "btn-ghost"}`}
            onClick={() => {
              setRenamingPresetId(null);
              setCreatingPreset((v) => !v);
              setNewPresetName("");
            }}
            title="Создать новый пресет персонажа"
          >
            <Plus size={12} />
            Новый
          </button>
        </div>

        <div className="preset-actions">
          <button
            type="button"
            className={`btn btn-sm ${renamingPresetId ? "btn-active" : ""}`}
            onClick={() => {
              if (renamingPresetId) {
                setRenamingPresetId(null);
                return;
              }
              const active = presets.find((p) => p.id === activePresetId);
              if (active) startRenamePreset(active);
            }}
            title="Переименовать пресет (или двойной клик по названию)"
          >
            <Pencil size={12} />
            Переименовать
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onDuplicatePreset}
            title="Создать копию текущего персонажа со всей его экипировкой"
          >
            <Copy size={12} />
            Дублировать
          </button>
          {presets.length > 1 && (
            <button
              type="button"
              className={`btn btn-sm ${
                confirmDeleteId === activePresetId ? "btn-danger" : "btn-ghost"
              }`}
              onClick={() => {
                if (activeEquippedCount === 0 || confirmDeleteId === activePresetId) {
                  onDeletePreset(activePresetId);
                  setConfirmDeleteId(null);
                } else {
                  setConfirmDeleteId(activePresetId);
                }
              }}
              onBlur={() => setConfirmDeleteId(null)}
              title={
                confirmDeleteId === activePresetId
                  ? "Нажми ещё раз для удаления пресета"
                  : "Удалить текущего персонажа"
              }
            >
              <Trash2 size={12} />
              {confirmDeleteId === activePresetId ? "Точно удалить?" : ""}
            </button>
          )}
        </div>

        {creatingPreset && (
          <div className="preset-inline-form">
            <input
              type="text"
              className="num-input"
              style={{ flex: "1 1 180px" }}
              value={newPresetName}
              onChange={(e) => setNewPresetName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitCreatePreset();
                if (e.key === "Escape") setCreatingPreset(false);
              }}
              placeholder="Например: Маг холода, Некромант, Лучник…"
              aria-label="Название нового пресета"
              autoFocus
            />
            <button type="button" className="btn btn-primary btn-sm" onClick={submitCreatePreset}>
              <Check size={12} />
              Создать
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setCreatingPreset(false)}
              aria-label="Отменить создание"
            >
              <X size={12} />
            </button>
          </div>
        )}

        {renamingPresetId && (
          <div className="preset-inline-form">
            <input
              type="text"
              className="num-input"
              style={{ flex: "1 1 180px" }}
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitRenamePreset();
                if (e.key === "Escape") setRenamingPresetId(null);
              }}
              placeholder="Название пресета"
              aria-label="Новое название пресета"
              autoFocus
            />
            <button type="button" className="btn btn-primary btn-sm" onClick={submitRenamePreset}>
              <Check size={12} />
              Сохранить
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setRenamingPresetId(null)}
              aria-label="Отменить переименование"
            >
              <X size={12} />
            </button>
          </div>
        )}
      </section>

      {/* Верхняя сводка сопротивлений и защиты */}
      <section className="char-totals-bar" aria-label="Сводка персонажа">
        <div className="res-strip">
          {resPills.map((r) => {
            const isShort = !r.isChaos && r.gap > 0.05;
            const isChaosNeg = r.isChaos && r.uncapped < -0.05;
            const pillClass = isShort || isChaosNeg ? "short" : r.isChaos ? "neutral" : "ok";
            const tooltip = r.isChaos
              ? `Вещи: +${Math.round(r.gear)}% · База: +${Math.round(r.base)}% = ${Math.round(r.uncapped)}% (кап ${Math.round(r.cap)}%, штраф актов на хаос не действует)`
              : `Вещи: +${Math.round(r.gear)}% · База: +${Math.round(r.base)}% · Штраф: ${Math.round(r.penalty)}% = ${Math.round(r.uncapped)}%${r.gap > 0.05 ? ` (до капа ${Math.round(r.cap)}% не хватает ${Math.round(r.gap)}%)` : ""}`;
            return (
              <div key={r.label} className={`res-pill ${pillClass}`} title={tooltip}>
                <span className="res-pill-label">
                  <span className="legend-dot" style={{ backgroundColor: r.color }} />
                  {r.label}
                </span>
                <span className="res-pill-val tabular">
                  {Math.round(r.capped)}%
                  {r.uncapped > r.capped + 0.5 && (
                    <span className="text-muted" style={{ fontSize: 11, fontWeight: 400 }}>
                      {" "}
                      ({Math.round(r.uncapped)}%)
                    </span>
                  )}
                </span>
                {isShort && (
                  <span className="res-pill-gap tabular">
                    до {Math.round(r.cap)}%: −{Math.round(r.gap)}%
                  </span>
                )}
              </div>
            );
          })}
          <button
            type="button"
            className={`btn btn-sm ${settingsOpen ? "btn-active" : "btn-ghost"}`}
            style={{ marginLeft: "auto" }}
            onClick={() => setSettingsOpen((v) => !v)}
          >
            <Settings2 size={13} />
            Штраф {profile.config.resPenalty}%
          </button>
        </div>

        <div className="char-def-line tabular">
          <span>Броня <strong>{Math.round(totals.armour)}</strong></span>
          <span>Уклонение <strong>{Math.round(totals.evasion)}</strong></span>
          <span>Энергощит <strong>{Math.round(totals.energyShield)}</strong></span>
          <span>ХП с вещей <strong>+{Math.round(totals.life)}</strong></span>
          <span>Дух <strong>{Math.round(totals.spirit)}</strong></span>
          <span>
            Сил/Ловк/Инт{" "}
            <strong>
              {Math.round(totals.strength)} / {Math.round(totals.dexterity)} /{" "}
              {Math.round(totals.intelligence)}
            </strong>
          </span>
        </div>

        {settingsOpen && (
          <div className="drawer">
            <label className="field-label">
              Название пресета
              <input
                type="text"
                className="num-input"
                value={profile.config.name}
                onChange={(e) => updateCfg("name", e.target.value)}
                placeholder="Например: Маг холода"
              />
            </label>
            <div className="inline-actions" style={{ justifyContent: "space-between" }}>
              <span className="sim-label">Штраф сопротивлений (по актам PoE2)</span>
              <div className="inline-actions">
                {[0, -10, -20, -30, -40, -50, -60].map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`btn btn-sm ${profile.config.resPenalty === p ? "btn-active" : ""}`}
                    onClick={() => updateCfg("resPenalty", p)}
                  >
                    {p}%
                  </button>
                ))}
              </div>
            </div>
            <div className="text-muted" style={{ fontSize: 11.5 }}>
              Если в PoE2 есть постоянные бонусы резистов за сюжетных боссов (+10%), укажи их в
              полях «База Огонь / Холод / Молния» — с самих вещей они не видны.
            </div>

            <div className="field-grid-4">
              <label className="field-label">
                Кап стихий %
                <input
                  type="number"
                  className="num-input"
                  value={profile.config.resCap}
                  onChange={(e) => updateCfg("resCap", Number(e.target.value) || 75)}
                />
              </label>
              <label className="field-label">
                База Огонь %
                <input
                  type="number"
                  className="num-input"
                  value={profile.config.baseFireRes}
                  onChange={(e) => updateCfg("baseFireRes", Number(e.target.value) || 0)}
                />
              </label>
              <label className="field-label">
                База Холод %
                <input
                  type="number"
                  className="num-input"
                  value={profile.config.baseColdRes}
                  onChange={(e) => updateCfg("baseColdRes", Number(e.target.value) || 0)}
                />
              </label>
              <label className="field-label">
                База Молния %
                <input
                  type="number"
                  className="num-input"
                  value={profile.config.baseLightningRes}
                  onChange={(e) => updateCfg("baseLightningRes", Number(e.target.value) || 0)}
                />
              </label>
              <label className="field-label">
                База Хаос %
                <input
                  type="number"
                  className="num-input"
                  value={profile.config.baseChaosRes}
                  onChange={(e) => updateCfg("baseChaosRes", Number(e.target.value) || 0)}
                />
              </label>
              <label className="field-label">
                База Сила
                <input
                  type="number"
                  className="num-input"
                  value={profile.config.baseStr}
                  onChange={(e) => updateCfg("baseStr", Number(e.target.value) || 0)}
                />
              </label>
              <label className="field-label">
                База Ловкость
                <input
                  type="number"
                  className="num-input"
                  value={profile.config.baseDex}
                  onChange={(e) => updateCfg("baseDex", Number(e.target.value) || 0)}
                />
              </label>
              <label className="field-label">
                База Интеллект
                <input
                  type="number"
                  className="num-input"
                  value={profile.config.baseInt}
                  onChange={(e) => updateCfg("baseInt", Number(e.target.value) || 0)}
                />
              </label>
            </div>
            <div className="field-grid" style={{ paddingTop: 6, borderTop: "1px solid var(--line-subtle)" }}>
              <label className="field-label">
                Лига для трейда (trade2)
                <input
                  type="text"
                  className="num-input"
                  value={profile.config.tradeLeague ?? "Standard"}
                  onChange={(e) => updateCfg("tradeLeague", e.target.value)}
                  placeholder="Standard"
                />
              </label>
              <label className="checkbox-label" style={{ alignSelf: "end", paddingBottom: 7 }}>
                <input
                  type="checkbox"
                  checked={profile.config.tradeRuSite ?? true}
                  onChange={(e) => updateCfg("tradeRuSite", e.target.checked)}
                />
                Открывать ru.pathofexile.com
              </label>
            </div>
            <div className="text-muted" style={{ fontSize: 11.5 }}>
              Базовые значения нужны, только если хочешь учесть сопротивления и атрибуты с дерева
              умений или амулета/камней. Профиль сохраняется автоматически.
            </div>
          </div>
        )}
      </section>

      {/* Диптих: слева 9 слотов, справа оценка кандидата */}
      <div className="char-diptych">
        {/* Левая колонка: Экипировка */}
        <section className="char-slots-col" aria-label="Экипировка персонажа">
          <div className="section-heading-row">
            <h2 className="section-heading">Экипировка ({totals.equippedCount}/9)</h2>
            <button
              type="button"
              className={`btn btn-sm ${equipCaptureMode ? "btn-primary" : ""}`}
              onClick={onToggleEquipCapture}
              title="Когда включено, каждый Ctrl+C по броне или бижутерии сразу надевается в нужный слот"
            >
              {equipCaptureMode ? "Одевать по Ctrl+C: ВКЛ" : "Одевать по Ctrl+C"}
            </button>
          </div>

          {equipCaptureMode && (
            <div className="capture-hint">
              Открой инвентарь в PoE2 и жми <strong>Ctrl+C</strong> по своим вещам — слоты
              заполнятся и сохранятся сами.
            </div>
          )}

          <div className="slot-list">
            {SLOT_ORDER.map(({ slot, label }) => {
              const item = profile.slots[slot];
              const isTargeted = candidate !== null && effectiveSlot === slot;
              return (
                <div
                  key={slot}
                  className={`gear-slot-row ${isTargeted ? "targeted" : ""}`}
                >
                  <div className="gear-slot-main">
                    <span className="gear-slot-label">{label}</span>
                    {item ? (
                      <div style={{ minWidth: 0 }}>
                        <div
                          className="gear-slot-name"
                          style={{ color: rarityColor(item.rarity) }}
                          title={`${item.name} — ${item.baseType}`}
                        >
                          {item.name || item.baseType}
                        </div>
                        <div className="gear-slot-summary tabular">{summarizeItem(item)}</div>
                      </div>
                    ) : (
                      <span className="text-muted" style={{ fontSize: 12 }}>
                        Пусто
                      </span>
                    )}
                  </div>

                  <div className="gear-slot-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onPasteToSlot(slot)}
                      title={`Вставить из буфера в «${label}»`}
                      aria-label={`Вставить из буфера в ${label}`}
                    >
                      <ClipboardPaste size={12} />
                    </button>
                    {item && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onClearSlot(slot)}
                        title={`Снять «${label}»`}
                        aria-label={`Снять ${label}`}
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Правая колонка: Анализ кандидата */}
        <section className="char-eval-col" aria-label="Оценка кандидата">
          <div className="section-heading-row">
            <h2 className="section-heading">Проверка брони и просадок</h2>
            <div className="inline-actions">
              <button type="button" className="btn btn-sm" onClick={onInspectClipboard}>
                <ClipboardPaste size={12} />
                Проверить из буфера
              </button>
              <button
                type="button"
                className={`btn btn-ghost btn-sm ${pasteOpen ? "btn-active" : ""}`}
                onClick={() => setPasteOpen((v) => !v)}
              >
                <FileText size={12} />
                Текст
              </button>
            </div>
          </div>

          {pasteOpen && (
            <div className="drawer">
              <textarea
                className="raw-textarea"
                style={{ minHeight: 96 }}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData("text");
                  if (pasted && pasted.includes("--------")) {
                    setTimeout(() => {
                      onParseCandidateText(pasted);
                      setDraft("");
                      setPasteOpen(false);
                    }, 0);
                  }
                }}
                placeholder="Вставь скопированную броню, шлем, ботинки, кольцо или щит из PoE2…"
                autoFocus
              />
              <div className="inline-actions" style={{ justifyContent: "space-between" }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!draft.trim()}
                  onClick={() => {
                    onParseCandidateText(draft);
                    setDraft("");
                    setPasteOpen(false);
                  }}
                >
                  Оценить
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setPasteOpen(false)}
                >
                  Закрыть
                </button>
              </div>
            </div>
          )}

          {!candidate ? (
            <div className="empty-eval-box">
              <p className="empty-desc" style={{ maxWidth: "38ch" }}>
                Выключи «Одевать по Ctrl+C» и скопируй любую вещь в игре — программа сравнит её с
                текущим слотом и покажет, вырастет ли защита и где просядут резисты.
              </p>
            </div>
          ) : (
            evaluation && (
              <div className="eval-body">
                <div className="eval-item-head">
                  <div style={{ minWidth: 0 }}>
                    <div
                      className="compare-item-name"
                      style={{ color: rarityColor(candidate.rarity) }}
                    >
                      {candidate.name || candidate.baseType}
                    </div>
                    <div className="text-muted" style={{ fontSize: 12 }}>
                      {candidate.baseType} · {slotLabelRu(effectiveSlot)}
                      {candidate.emptySockets > 0
                        ? ` · Пустых гнёзд: ${candidate.emptySockets}`
                        : ""}
                      {candidate.affixes?.detected
                        ? ` · П ${candidate.affixes.prefixes}/${candidate.affixes.maxPrefixes} · С ${candidate.affixes.suffixes}/${candidate.affixes.maxSuffixes}`
                        : ""}
                    </div>
                  </div>
                  <div className="inline-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onEquipCandidate(simRunes)}
                    >
                      Надеть в слот
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onOpenGearTrade(candidate)}
                      title="Открыть поиск аналогов на pathofexile.com/trade2"
                    >
                      <ExternalLink size={12} />
                      Трейд
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={onClearCandidate}
                    >
                      Скрыть
                    </button>
                  </div>
                </div>

                {simRunes.length > 0 && (
                  <div className="armor-rune-sim">
                    <span className="sim-label" style={{ fontSize: 12 }}>
                      Примерить руны в гнёзда:
                    </span>
                    <div className="socket-list">
                      {simRunes.map((rune, idx) => (
                        <div key={idx} className="socket-row">
                          <span className="socket-row-label">
                            <span className={`socket-dot ${rune.id !== "empty" ? "filled" : ""}`} />
                            Гнездо {idx + 1}
                          </span>
                          <select
                            className="select-input"
                            value={rune.id}
                            aria-label={`Руна для гнезда брони ${idx + 1}`}
                            onChange={(e) => {
                              const picked =
                                armorRunes.find((r) => r.id === e.target.value) ?? armorRunes[0];
                              setSimRunes((prev) =>
                                prev.map((item, i) => (i === idx ? picked : item))
                              );
                            }}
                          >
                            {armorRunes.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(candidate.slot === "ring1" || candidate.slot === "ring2") && (
                  <div className="inline-actions">
                    <span className="text-muted" style={{ fontSize: 12 }}>
                      Сравнить со слотом:
                    </span>
                    <button
                      type="button"
                      className={`btn btn-sm ${effectiveSlot === "ring1" ? "btn-active" : ""}`}
                      onClick={() => onCandidateSlotChange("ring1")}
                    >
                      Кольцо 1
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${effectiveSlot === "ring2" ? "btn-active" : ""}`}
                      onClick={() => onCandidateSlotChange("ring2")}
                    >
                      Кольцо 2
                    </button>
                  </div>
                )}

                <div className={`eval-verdict ${verdictMeta(evaluation.verdict).cls}`}>
                  <div className="eval-verdict-title">
                    {verdictMeta(evaluation.verdict).label}
                  </div>
                  <div className="text-secondary" style={{ fontSize: 12.5 }}>
                    {evaluation.verdictSummary}
                  </div>
                </div>

                {evaluation.weaponDpsImpact && (
                  <div className="dps-impact-row tabular">
                    <Swords size={14} style={{ color: "var(--accent-sim)", flexShrink: 0 }} />
                    <span>
                      Влияние на DPS оружия: {fmtDps(evaluation.weaponDpsImpact.beforeDps)} →{" "}
                      <strong>{fmtDps(evaluation.weaponDpsImpact.afterDps)}</strong>{" "}
                      <span
                        className={
                          evaluation.weaponDpsImpact.deltaDps >= 0 ? "text-up" : "text-down"
                        }
                      >
                        ({fmtSignedDps(evaluation.weaponDpsImpact.deltaDps)} /{" "}
                        {fmtSignedPct(evaluation.weaponDpsImpact.deltaPct)})
                      </span>
                      {evaluation.weaponDpsImpact.deltaProjLevels !== 0 && (
                        <>
                          {" "}
                          · Умения снарядов{" "}
                          <strong className={evaluation.weaponDpsImpact.deltaProjLevels > 0 ? "text-up" : "text-down"}>
                            {evaluation.weaponDpsImpact.deltaProjLevels > 0 ? "+" : ""}
                            {evaluation.weaponDpsImpact.deltaProjLevels}
                          </strong>
                        </>
                      )}
                    </span>
                  </div>
                )}

                {evaluation.alerts.length > 0 && (
                  <div className="alerts-list">
                    {evaluation.alerts.map((alert, idx) => (
                      <div key={idx} className={`alert-row ${alert.severity}`}>
                        {alert.severity === "critical" ? (
                          <ShieldAlert size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                        ) : alert.severity === "warning" ? (
                          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                        ) : (
                          <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div className="alert-title">{alert.title}</div>
                          <div className="alert-detail tabular">{alert.detail}</div>
                          {alert.hint && <div className="alert-hint">{alert.hint}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {evaluation.rebalanceHints && evaluation.rebalanceHints.length > 0 && (
                  <div className="rebalance-box">
                    <Sparkles size={14} style={{ color: "var(--accent-sim)", flexShrink: 0, marginTop: 1 }} />
                    <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                      <span className="alert-title" style={{ color: "var(--accent-sim)" }}>
                        Балансировка рун (перекап)
                      </span>
                      {evaluation.rebalanceHints.map((hint, idx) => (
                        <span key={idx} className="alert-detail">
                          {hint}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="diff-table">
                  {diffRows.map((row) => (
                    <div key={row.label} className="diff-row tabular">
                      <span className="diff-label">{row.label}</span>
                      <span className="text-muted">
                        {Math.round(row.b)}
                        {row.suffix} →{" "}
                        <strong style={{ color: "var(--text-primary)" }}>
                          {Math.round(row.a)}
                          {row.suffix}
                        </strong>
                      </span>
                      <span
                        className={`diff-delta ${
                          row.d > 0.05 ? "text-up" : row.d < -0.05 ? "text-down" : "text-muted"
                        }`}
                      >
                        {fmtSignedInt(row.d, row.suffix)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )
          )}
        </section>
      </div>
    </div>
  );
}
