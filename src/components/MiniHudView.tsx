import { ExternalLink, Maximize2 } from "lucide-react";
import { fmtDps, fmtNum, fmtSignedDps, fmtSignedPct, rarityColor } from "../lib/format";
import { slotLabelRu } from "./CharacterView";
import type {
  CasterMode,
  CombinedDpsResult,
  DpsBreakdown,
  GearItem,
  GearSlot,
  GearSwapEvaluation,
  SkeletonArmyDpsResult,
  SpellDpsResult,
  UpgradeSimulationResult,
  WeaponStats,
} from "../types/poe2";

interface MiniHudViewProps {
  focus: "weapon" | "gear";
  onFocusChange: (focus: "weapon" | "gear") => void;
  watchEnabled: boolean;
  onToggleWatch: () => void;
  onExpand: () => void;
  hotkey: string;
  activeStats: WeaponStats | null;
  activeDps: DpsBreakdown;
  simResult: UpgradeSimulationResult | null;
  combinedDps: CombinedDpsResult | null;
  casterMode: CasterMode;
  spellResult: SpellDpsResult | null;
  armyResult: SkeletonArmyDpsResult | null;
  includeGearInDps: boolean;
  gearCandidate: GearItem | null;
  gearCandidateSlot: GearSlot | null;
  gearEval: GearSwapEvaluation | null;
  onEquipCandidate: () => void;
  onOpenWeaponTrade: () => void;
  onOpenGearTrade: () => void;
}

export function MiniHudView({
  focus,
  onFocusChange,
  watchEnabled,
  onToggleWatch,
  onExpand,
  hotkey,
  activeStats,
  activeDps,
  simResult,
  combinedDps,
  casterMode,
  spellResult,
  armyResult,
  includeGearInDps,
  gearCandidate,
  gearCandidateSlot,
  gearEval,
  onEquipCandidate,
  onOpenWeaponTrade,
  onOpenGearTrade,
}: MiniHudViewProps) {
  const hasSim = simResult !== null && Math.abs(simResult.deltaTotalDps) > 0.05;
  const shownDps =
    includeGearInDps && combinedDps && combinedDps.sources.length > 0
      ? combinedDps.combined
      : hasSim && simResult
      ? simResult.simulated
      : activeDps;

  const hasWeapon = activeStats !== null;
  const hasGear = gearCandidate !== null;
  const effectiveFocus =
    focus === "gear" && hasGear ? "gear" : hasWeapon ? "weapon" : hasGear ? "gear" : "none";

  const verdictLabel =
    gearEval?.verdict === "upgrade"
      ? { text: "Апгрейд", cls: "up" }
      : gearEval?.verdict === "upgradeWithGaps"
      ? { text: "С просадками", cls: "warn" }
      : gearEval?.verdict === "downgrade"
      ? { text: "Хуже", cls: "down" }
      : { text: "Равно", cls: "flat" };

  return (
    <div className="mini-hud">
      <header className="mini-hud-bar" data-tauri-drag-region="">
        <div className="mini-hud-left">
          <span className="mini-hud-brand">PoE2 HUD</span>
          <span className="hotkey-chip" title="Показать или скрыть окно поверх игры">
            {hotkey}
          </span>
        </div>

        <div className="mini-hud-actions">
          <button
            type="button"
            className={`btn btn-sm ${watchEnabled ? "btn-active" : ""}`}
            onClick={onToggleWatch}
            style={{ padding: "2px 7px", fontSize: 11 }}
          >
            <span className={`pulse-dot ${watchEnabled ? "on" : ""}`} />
            Ctrl+C
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onExpand}
            style={{ padding: "2px 7px", fontSize: 11 }}
            title="Вернуться в полный режим"
          >
            <Maximize2 size={11} />
          </button>
        </div>
      </header>

      {hasWeapon && hasGear && (
        <div className="mini-hud-switch">
          <button
            type="button"
            className={`mini-tab ${effectiveFocus === "weapon" ? "active" : ""}`}
            onClick={() => onFocusChange("weapon")}
          >
            Оружие
          </button>
          <button
            type="button"
            className={`mini-tab ${effectiveFocus === "gear" ? "active" : ""}`}
            onClick={() => onFocusChange("gear")}
          >
            Броня
          </button>
        </div>
      )}

      <div className="mini-hud-body">
        {effectiveFocus === "weapon" && activeStats && (
          <>
            <div className="mini-item-head">
              <span
                className="mini-item-name"
                style={{ color: rarityColor(activeStats.rarity) }}
                title={activeStats.name}
              >
                {activeStats.name || activeStats.baseType}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onOpenWeaponTrade}
                title="Открыть поиск на pathofexile.com/trade2"
                style={{ padding: "2px 6px" }}
              >
                <ExternalLink size={12} />
              </button>
            </div>

            {activeStats.kind && activeStats.kind !== "martial" && casterMode === "spell" && spellResult ? (
              <>
                <div className="mini-dps-row tabular">
                  <span className="mini-dps-big">{fmtDps(spellResult.totalDps)}</span>
                  <span className="dps-unit">DPS чар</span>
                  {spellResult.weaponDpsGainPct > 0.5 && (
                    <span className="delta-pill up">+{spellResult.weaponDpsGainPct.toFixed(0)}%</span>
                  )}
                </div>
                <div className="mini-stats-line tabular">
                  <span>{spellResult.spellLabel}</span>
                  <span>Ур. {spellResult.effectiveGemLevel}</span>
                  <span>{fmtNum(spellResult.castsPerSecond, 2)}/с</span>
                </div>
                <div className="mini-stats-line tabular text-muted">
                  <span>+Ур. {spellResult.weaponAppliedLevels}</span>
                  <span>Урон +{Math.round(spellResult.weaponAppliedIncDmgPct)}%</span>
                  {activeStats.affixes?.detected && (
                    <span>
                      П {activeStats.affixes.prefixes}/{activeStats.affixes.maxPrefixes} · С{" "}
                      {activeStats.affixes.suffixes}/{activeStats.affixes.maxSuffixes}
                    </span>
                  )}
                </div>
              </>
            ) : activeStats.kind && activeStats.kind !== "martial" && armyResult ? (
              <>
                <div className="mini-dps-row tabular">
                  <span className="mini-dps-big">{fmtDps(armyResult.totalDps)}</span>
                  <span className="dps-unit">DPS скелетов</span>
                </div>
                <div className="mini-stats-line tabular">
                  <span className={armyResult.overSpirit ? "text-down" : ""}>
                    Дух {Math.round(armyResult.spiritUsed)}/{Math.round(armyResult.spiritAvailable)}
                  </span>
                  <span>Скелетов {armyResult.totalMinions}</span>
                  <span>Ур. {armyResult.effectiveGemLevel}</span>
                </div>
                <div className="mini-stats-line tabular text-muted">
                  <span>+Ур. присп. {activeStats.caster?.minionSkillLevels ?? 0}</span>
                  <span>+Ур. чар {activeStats.caster?.spellSkillLevels ?? 0}</span>
                  {activeStats.affixes?.detected && (
                    <span>
                      П {activeStats.affixes.prefixes}/{activeStats.affixes.maxPrefixes} · С{" "}
                      {activeStats.affixes.suffixes}/{activeStats.affixes.maxSuffixes}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="mini-dps-row tabular">
                  <span className="mini-dps-big">{fmtDps(shownDps.totalDps)}</span>
                  <span className="dps-unit">DPS</span>
                  {hasSim && simResult && !includeGearInDps && (
                    <span
                      className={`delta-pill ${
                        simResult.deltaTotalDps >= 0 ? "up" : "down"
                      }`}
                      style={{ fontSize: 11, padding: "2px 7px" }}
                    >
                      {fmtSignedPct(simResult.deltaTotalPct)}
                    </span>
                  )}
                  {includeGearInDps && combinedDps && Math.abs(combinedDps.deltaDps) > 0.05 && (
                    <span className="delta-pill up" style={{ fontSize: 11, padding: "2px 7px" }}>
                      {fmtSignedDps(combinedDps.deltaDps)} от шмота
                    </span>
                  )}
                </div>

                <div className="mini-stats-line tabular">
                  <span>Физ {fmtDps(shownDps.physDps)}</span>
                  <span>Стих {fmtDps(shownDps.eleDps)}</span>
                  <span>Хаос {fmtDps(shownDps.chaosDps)}</span>
                </div>

                <div className="mini-stats-line tabular text-muted">
                  <span>{fmtNum(shownDps.attacksPerSecond, 2)} ат/с</span>
                  <span>Крит {fmtNum(shownDps.critChance, 2)}%</span>
                  {activeStats.affixes?.detected && (
                    <span>
                      П {activeStats.affixes.prefixes}/{activeStats.affixes.maxPrefixes} · С{" "}
                      {activeStats.affixes.suffixes}/{activeStats.affixes.maxSuffixes}
                    </span>
                  )}
                </div>
              </>
            )}
          </>
        )}

        {effectiveFocus === "gear" && gearCandidate && (
          <>
            <div className="mini-item-head">
              <div style={{ minWidth: 0 }}>
                <div
                  className="mini-item-name"
                  style={{ color: rarityColor(gearCandidate.rarity) }}
                >
                  {gearCandidate.name || gearCandidate.baseType}
                </div>
                <div className="text-muted" style={{ fontSize: 11 }}>
                  {slotLabelRu(gearCandidateSlot ?? gearCandidate.slot)}
                  {gearCandidate.affixes?.detected
                    ? ` · П ${gearCandidate.affixes.prefixes}/${gearCandidate.affixes.maxPrefixes} · С ${gearCandidate.affixes.suffixes}/${gearCandidate.affixes.maxSuffixes}`
                    : ""}
                </div>
              </div>
              <div className="inline-actions" style={{ gap: 4 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ padding: "2px 8px", fontSize: 11 }}
                  onClick={onEquipCandidate}
                >
                  Надеть
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onOpenGearTrade}
                  title="Поиск на трейде"
                  style={{ padding: "2px 6px" }}
                >
                  <ExternalLink size={12} />
                </button>
              </div>
            </div>

            {gearEval && (
              <>
                <div className={`mini-verdict ${verdictLabel.cls}`}>
                  {verdictLabel.text}
                </div>

                {gearEval.weaponDpsImpact && (
                  <div className="mini-stats-line tabular">
                    <span>
                      DPS оружия:{" "}
                      <strong
                        className={
                          gearEval.weaponDpsImpact.deltaDps >= 0 ? "text-up" : "text-down"
                        }
                      >
                        {fmtSignedDps(gearEval.weaponDpsImpact.deltaDps)} (
                        {fmtSignedPct(gearEval.weaponDpsImpact.deltaPct)})
                      </strong>
                    </span>
                  </div>
                )}

                <div className="mini-alerts">
                  {gearEval.alerts.slice(0, 3).map((a, idx) => (
                    <div key={idx} className={`mini-alert ${a.severity}`}>
                      <strong>{a.title}:</strong> {a.detail}
                    </div>
                  ))}
                  {gearEval.alerts.length === 0 && (
                    <div className="text-muted" style={{ fontSize: 11.5 }}>
                      {gearEval.verdictSummary}
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}

        {effectiveFocus === "none" && (
          <div className="text-muted" style={{ fontSize: 12, textAlign: "center", padding: "24px 8px" }}>
            Нажми <strong>Ctrl+C</strong> на предмете в PoE2 — результат появится здесь.
          </div>
        )}
      </div>
    </div>
  );
}
