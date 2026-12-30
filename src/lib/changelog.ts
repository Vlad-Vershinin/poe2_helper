export const LAST_SEEN_VERSION_KEY = "poe2_dps_forge_last_seen_version_v1";
export const PENDING_RELEASE_NOTES_KEY = "poe2_dps_forge_pending_release_notes_v1";

export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  changes: string[];
}

export interface PendingReleaseNotes {
  version: string;
  notes: string;
  releaseUrl: string;
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "0.3.1",
    date: "2026-12-31",
    title: "Исправление одинаковых рун, полный каталог рун и переименование пресетов",
    changes: [
      "Исправлено отображение 2–3 одинаковых рун на оружии и броне: склеенные игрой строки `(rune)` теперь раскладываются по всем занятым гнёздам.",
      "Добавлен полный каталог рун и ключевых ядер души PoE2 (все тиры от Малых до Идеальных: Железные, Закалённые, Пустыни, Ледниковые, Шторма, Тела, Разума, Стойкости/Искусности/Решимости, скорости и утилити-руны).",
      "Улучшено переименование пресетов персонажей: добавлены двойной клик по пресету, заметная кнопка «Переименовать» и поле названия в настройках.",
    ],
  },
  {
    version: "0.3.0",
    date: "2026-12-25",
    title: "Пресеты персонажей",
    changes: [
      "Добавлены пресеты персонажей: можно хранить отдельные наборы брони, бижутерии, штрафа актов и настроек для каждого персонажа без ручного перекидывания вещей.",
      "Вверху вкладки «Персонаж» появились переключение, создание, переименование, дублирование и удаление пресетов; при 2+ персонажах доступен быстрый переключатель прямо в шапке.",
      "К каждому персонажу привязаны его настройки заклинания и армии скелетов, а старый одиночный профиль мигрирует автоматически без потери вещей.",
    ],
  },
  {
    version: "0.2.2",
    date: "2026-12-25",
    title: "Режим «Чары (Маг)» для посохов и жезлов",
    changes: [
      "Добавлен калькулятор DPS заклинаний (Холод, Огонь, Молния, Хаос, Физика + свои цифры из игры) с автовыбором режима: посохи и магические жезлы открываются в «Чарах», скипетры — в «Скелетах».",
      "Уровни умений и Gain as Extra теперь разбираются отдельно по стихиям — чужие стихийные моды на посохе не искажают расчёт и подсвечиваются подсказкой.",
      "Добавлено сравнение двух посохов/жезлов по DPS выбранного заклинания и отображение DPS чар в Мини-HUD.",
    ],
  },
  {
    version: "0.2.1",
    date: "2026-12-20",
    title: "Переименование в PoE2 Helper и список изменений",
    changes: [
      "Программа переименована из PoE2 DPS Forge в PoE2 Helper — название теперь отражает все возможности: оружие, броню, резисты, скелетов, трейд и оверлей.",
      "Добавлено окно «Что нового» после обновления — показывает список изменений новой версии, но не открывается при первой чистой установке.",
      "Тестовый релиз для проверки автоматического обновления прямо из приложения.",
    ],
  },
  {
    version: "0.2.0",
    date: "2026-12-20",
    title: "Встроенный авто-апдейтер",
    changes: [
      "Автоматическая проверка новых версий на GitHub Releases при запуске и вручную по клику на версию в шапке.",
      "Скачивание обновления прямо в приложении с прогресс-баром и проверкой контрольной суммы SHA-256.",
      "Поддержка автообновления для NSIS-установщика и portable-версии poe2_helper.exe.",
    ],
  },
];

export function isNewerSemver(current: string, latest: string): boolean {
  const parse = (raw: string): [number, number, number, string | null] | null => {
    const clean = raw.trim().replace(/^[vV]/, "").split("+")[0].trim();
    const dashIdx = clean.indexOf("-");
    const core = dashIdx >= 0 ? clean.slice(0, dashIdx).trim() : clean;
    const pre = dashIdx >= 0 ? clean.slice(dashIdx + 1).trim() || null : null;
    const parts = core.split(".");
    if (parts.length < 2 || parts.length > 3) return null;
    const major = Number(parts[0]);
    const minor = Number(parts[1]);
    const patch = parts.length === 3 ? Number(parts[2]) : 0;
    if (!Number.isInteger(major) || !Number.isInteger(minor) || !Number.isInteger(patch)) {
      return null;
    }
    return [major, minor, patch, pre];
  };
  const c = parse(current);
  const l = parse(latest);
  if (!c || !l) return false;
  for (let i = 0; i < 3; i++) {
    if (l[i] !== c[i]) return (l[i] as number) > (c[i] as number);
  }
  if (c[3] && !l[3]) return true;
  if (!c[3] && l[3]) return false;
  if (c[3] && l[3]) return l[3] > c[3];
  return false;
}

export function savePendingReleaseNotes(payload: PendingReleaseNotes): void {
  try {
    localStorage.setItem(PENDING_RELEASE_NOTES_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function readPendingReleaseNotes(version: string): PendingReleaseNotes | null {
  try {
    const raw = localStorage.getItem(PENDING_RELEASE_NOTES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingReleaseNotes>;
    if (parsed.version === version && typeof parsed.notes === "string") {
      return {
        version: parsed.version,
        notes: parsed.notes,
        releaseUrl: typeof parsed.releaseUrl === "string" ? parsed.releaseUrl : "",
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function clearPendingReleaseNotes(): void {
  try {
    localStorage.removeItem(PENDING_RELEASE_NOTES_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getEntriesForUpdate(
  currentVersion: string,
  previousVersion: string | null
): ChangelogEntry[] {
  const matched =
    previousVersion !== null
      ? CHANGELOG.filter(
          (entry) =>
            isNewerSemver(previousVersion, entry.version) &&
            !isNewerSemver(currentVersion, entry.version)
        )
      : CHANGELOG.filter((entry) => entry.version === currentVersion);

  if (matched.length > 0) return matched;

  const pending = readPendingReleaseNotes(currentVersion);
  if (pending) {
    const lines = pending.notes
      .split(/\r?\n/)
      .map((line) => line.trim().replace(/^[-*•]\s+/, ""))
      .filter((line) => line.length > 0);
    if (lines.length > 0) {
      return [
        {
          version: currentVersion,
          date: "",
          title: "Изменения в этом релизе",
          changes: lines,
        },
      ];
    }
  }

  return [
    {
      version: currentVersion,
      date: "",
      title: "Обновление установлено",
      changes: [
        "Приложение обновлено до новой версии. Подробности доступны на странице релиза GitHub.",
      ],
    },
  ];
}
