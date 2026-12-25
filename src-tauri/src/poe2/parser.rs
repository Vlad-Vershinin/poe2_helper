use super::models::{
    AffixCounts, CasterWeaponStats, DamageRange, DetectedRune, ParseError, Rarity, WeaponKind,
    WeaponStats,
};

/// Определяет вид оружия по `Item Class:` / `Класс предмета:` (EN и RU).
pub fn detect_weapon_kind(item_class: &str) -> WeaponKind {
    let lower = item_class.trim().to_lowercase();
    if lower.contains("wand") || lower.contains("жезл") {
        WeaponKind::Wand
    } else if lower.contains("sceptre") || lower.contains("скипетр") {
        WeaponKind::Sceptre
    } else if (lower.contains("staff") || lower.contains("staves") || lower.contains("посох"))
        && !lower.contains("quarterst")
        && !lower.contains("боевой посох")
        && !lower.contains("боевые посох")
    {
        WeaponKind::Staff
    } else {
        WeaponKind::Martial
    }
}

const SECTION_DIVIDER: &str = "--------";

/// Быстрая проверка, похож ли текст из буфера обмена на скопированный предмет PoE2.
/// Работает по заимствованному срезу `&str` — никаких аллокаций памяти.
pub fn is_poe2_item_text(text: &str) -> bool {
    let cleaned = text.trim_start_matches('\u{feff}');
    if !cleaned.contains(SECTION_DIVIDER) {
        return false;
    }
    cleaned.lines().any(|line| {
        let l = line.trim();
        l.starts_with("Rarity:")
            || l.starts_with("Редкость:")
            || l.starts_with("Item Class:")
            || l.starts_with("Класс предмета:")
    })
}

/// Основная функция парсинга текста предмета из буфера обмена PoE2 (EN и RU локали).
pub fn parse_poe2_weapon(raw: &str) -> Result<WeaponStats, ParseError> {
    let normalized = raw.trim_start_matches('\u{feff}').replace("\r\n", "\n");
    if normalized.trim().is_empty() {
        return Err(ParseError::InvalidFormat("пустой текст".into()));
    }
    if !is_poe2_item_text(&normalized) {
        return Err(ParseError::NotPoeItem);
    }

    // Разбиваем текст на секции по разделителю `--------` с помощью итератора.
    let sections: Vec<Vec<&str>> = normalized
        .split(SECTION_DIVIDER)
        .map(|block| {
            block
                .lines()
                .map(str::trim)
                .filter(|line| !line.is_empty())
                .collect::<Vec<&str>>()
        })
        .filter(|lines| !lines.is_empty())
        .collect();

    if sections.is_empty() {
        return Err(ParseError::InvalidFormat("нет непустых секций".into()));
    }

    let mut stats = WeaponStats {
        raw_text: Some(normalized.clone()),
        ..WeaponStats::default()
    };

    // 1. Заголовок (первая секция): Item Class, Rarity, Name / Base Type.
    parse_header(sections[0].as_slice(), &mut stats);
    stats.kind = detect_weapon_kind(&stats.item_class);
    set_max_affixes(stats.rarity, &mut stats.affixes);
    let is_caster = stats.kind != WeaponKind::Martial;

    // 2. Остальные секции: свойства, требования, сокеты, флаги, моды.
    let mut has_typed_elemental = false;
    let mut elemental_summary_ranges: Vec<DamageRange> = Vec::new();
    let mut phys_was_augmented = false;
    let mut in_socket_section_just_passed = false;

    for section in &sections[1..] {
        // Пропускаем секцию требований (`Requirements:` / `Требования:`) —
        // там нет урона, только Level/Str/Dex/Int.
        if let Some(first) = section.first() {
            if first.starts_with("Requirements:") || first.starts_with("Требования:") {
                in_socket_section_just_passed = false;
                continue;
            }
        }

        let mut section_had_sockets = false;
        let mut section_had_property = false;

        for &line in section {
            // Строки продвинутого описания (Ctrl+Alt+C) вроде `{ Prefix Modifier ... }`
            if line.starts_with('{') && line.ends_with('}') {
                count_affix_header(line, &mut stats.affixes);
                continue;
            }
            // Подсказки-напоминания в скобках
            if line.starts_with('(') && line.ends_with(')') {
                continue;
            }

            // Однострочные требования вроде `Требуется: Уровень 33, 60 Ловк`
            if line.starts_with("Requires:") || line.starts_with("Требуется:") {
                continue;
            }

            if line == "Corrupted" || line == "Осквернено" {
                stats.corrupted = true;
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Item Level:", "Уровень предмета:"]) {
                if let Some(ilvl) = extract_first_u32(val) {
                    stats.item_level = Some(ilvl);
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Sockets:", "Гнёзда:", "Гнезда:"]) {
                stats.sockets = count_sockets(val);
                section_had_sockets = true;
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Quality:", "Качество:"]) {
                if let Some(q) = extract_first_u32(val) {
                    stats.quality = q;
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Physical Damage:", "Физический урон:"]) {
                if let Some(range) = parse_damage_range(val) {
                    stats.physical = range;
                    if val.contains("(augmented)") || val.contains("(усилен") || val.contains("(увеличен") {
                        phys_was_augmented = true;
                    }
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Fire Damage:", "Урон от огня:"]) {
                if let Some(range) = parse_damage_range(val) {
                    stats.fire = range;
                    has_typed_elemental = true;
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Cold Damage:", "Урон от холода:"]) {
                if let Some(range) = parse_damage_range(val) {
                    stats.cold = range;
                    has_typed_elemental = true;
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Lightning Damage:", "Урон от молнии:"]) {
                if let Some(range) = parse_damage_range(val) {
                    stats.lightning = range;
                    has_typed_elemental = true;
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Chaos Damage:", "Урон хаосом:"]) {
                if let Some(range) = parse_damage_range(val) {
                    stats.chaos = range;
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Elemental Damage:", "Урон от стихий:"]) {
                elemental_summary_ranges.extend(parse_elemental_summary_line(val, &mut stats, &mut has_typed_elemental));
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Attacks per Second:", "Атак в секунду:"]) {
                if let Some(aps) = extract_first_f64(val) {
                    stats.attacks_per_second = aps;
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(
                line,
                &[
                    "Critical Hit Chance:",
                    "Critical Strike Chance:",
                    "Шанс критического удара:",
                    "Шанс крит. попадания:",
                ],
            ) {
                if let Some(crit) = extract_first_f64(val) {
                    stats.crit_chance = crit;
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Spirit:", "Дух:"]) {
                if let Some(sp) = extract_first_f64(val) {
                    stats.caster.spirit += sp;
                }
                section_had_property = true;
                continue;
            }

            if let Some(val) = strip_any_prefix(line, &["Grants Skill:", "Дарует умение:"]) {
                let skill = val.trim();
                if !skill.is_empty() {
                    let sl = skill.to_lowercase();
                    if sl.contains("skeletal warrior") || sl.contains("скелет-воин") {
                        stats.caster.grants_skeletal_warrior = true;
                    }
                    stats.caster.granted_skills.push(skill.to_string());
                }
                continue;
            }

            // Пропускаем прочие известные строки свойств оружия вроде дальности/перезарядки
            if line.starts_with("Weapon Range:")
                || line.starts_with("Дальность оружия:")
                || line.starts_with("Reload Time:")
                || line.starts_with("Время перезарядки:")
                || line.starts_with("Unidentified")
                || line.starts_with("Неопознано")
            {
                continue;
            }

            // Всё остальное — потенциальные моды или эффекты вставленных рун.
            if !section_had_property {
                let is_rune = line.contains("(rune)")
                    || line.contains("(руна)")
                    || line.contains("(enchant)")
                    || in_socket_section_just_passed && section.iter().all(|l| l.contains("(rune)") || l.contains("(руна)"));
                let clean_mod_raw = strip_trailing_tags(line);
                if clean_mod_raw.is_empty() {
                    continue;
                }
                let clean_mod = strip_roll_annotations(clean_mod_raw);

                stats.mods.push(line.to_string());

                if is_rune {
                    if let Some(rune) = parse_rune_line(&clean_mod) {
                        stats.local_inc_phys_pct += rune.inc_phys_pct;
                        stats.local_inc_phys_from_runes_pct += rune.inc_phys_pct;
                        stats.detected_runes.push(rune);
                        continue;
                    }
                }

                // Локальные % increased Physical Damage (игнорируем глобальные формулировки)
                if let Some(pct) = parse_local_inc_phys_pct(&clean_mod) {
                    stats.local_inc_phys_pct += pct;
                    continue;
                }

                // Локальные % increased Attack Speed
                if let Some(pct) = parse_local_inc_aps_pct(&clean_mod) {
                    stats.local_inc_aps_pct += pct;
                }

                // Моды жезлов, скипетров и посохов заклинателя (чары, приспешники, ауры присутствия)
                if is_caster {
                    apply_caster_or_minion_mod(&clean_mod, &mut stats.caster);
                }
            }
        }

        in_socket_section_just_passed = section_had_sockets;
    }

    // Если отдельных строк Fire/Cold/Lightning не было, используем суммарные диапазоны
    // из `Elemental Damage:` — без двойного счёта!
    if !has_typed_elemental && !elemental_summary_ranges.is_empty() {
        let combined = elemental_summary_ranges
            .iter()
            .fold(DamageRange::zero(), |acc, r| acc.add(r));
        stats.elemental_untyped = combined;
    }

    // Валидация: боевое оружие обязано иметь APS > 0 и хотя бы один ненулевой диапазон урона.
    // Жезлы, скипетры и посохи заклинателя принимаются без APS (по классу предмета).
    let has_any_damage = !stats.physical.is_zero()
        || !stats.fire.is_zero()
        || !stats.cold.is_zero()
        || !stats.lightning.is_zero()
        || !stats.elemental_untyped.is_zero()
        || !stats.chaos.is_zero();

    if !is_caster && (stats.attacks_per_second <= 0.0 || !has_any_damage) {
        return Err(ParseError::NotAWeapon);
    }

    // Подсказка для симулятора, если физический урон был увеличен,
    // но локальный % мод не распознался (например, урезанный текст с сайта).
    if !stats.physical.is_zero()
        && phys_was_augmented
        && stats.local_inc_phys_pct <= f64::EPSILON
        && stats.quality == 0
    {
        stats.warnings.push(
            "Физический урон помечен (augmented), но локальный % increased Physical Damage не найден в модах. Если в оружии есть % физ. урона, укажи его вручную перед симуляцией Железных рун."
                .to_string(),
        );
    }

    Ok(stats)
}

pub(crate) fn parse_header_common(lines: &[&str]) -> (String, String, String, Rarity) {
    let mut item_class = String::new();
    let mut rarity = Rarity::Unknown;
    let mut title_lines: Vec<&str> = Vec::new();

    for &line in lines {
        if let Some(val) = strip_any_prefix(line, &["Item Class:", "Класс предмета:"]) {
            item_class = val.trim().to_string();
        } else if let Some(val) = strip_any_prefix(line, &["Rarity:", "Редкость:"]) {
            rarity = parse_rarity(val.trim());
        } else {
            title_lines.push(line);
        }
    }

    let (name, base_type) = match title_lines.as_slice() {
        [single] => ((*single).to_string(), (*single).to_string()),
        [name, base, ..] => ((*name).to_string(), (*base).to_string()),
        [] => (String::new(), String::new()),
    };

    (name, base_type, item_class, rarity)
}

fn parse_header(lines: &[&str], stats: &mut WeaponStats) {
    let (name, base_type, item_class, rarity) = parse_header_common(lines);
    stats.name = name;
    stats.base_type = base_type;
    stats.item_class = item_class;
    stats.rarity = rarity;
}

fn parse_rarity(value: &str) -> Rarity {
    match value.to_lowercase().as_str() {
        "normal" | "обычный" | "обычная" | "обычное" => Rarity::Normal,
        "magic" | "волшебный" | "волшебная" | "волшебное" => Rarity::Magic,
        "rare" | "редкий" | "редкая" | "редкое" => Rarity::Rare,
        "unique" | "уникальный" | "уникальная" | "уникальное" => Rarity::Unique,
        _ => Rarity::Unknown,
    }
}

/// Проверяет список возможных префиксов и возвращает хвост строки после совпадения.
pub(crate) fn strip_any_prefix<'a>(line: &'a str, prefixes: &[&str]) -> Option<&'a str> {
    for prefix in prefixes {
        if let Some(rest) = line.strip_prefix(prefix) {
            return Some(rest.trim());
        }
    }
    None
}

pub(crate) fn strip_trailing_tags(line: &str) -> &str {
    let mut s = line.trim();
    loop {
        if s.ends_with(')') {
            if let Some(idx) = s.rfind(" (") {
                s = s[..idx].trim();
                continue;
            }
        }
        break;
    }
    s
}

/// Удаляет аннотации диапазонов роллов из Ctrl+Alt+C, идущие сразу после числа:
/// `40(40-49)%` → `40%`, `5(4-6) до 9(7-10)` → `5 до 9`, `+11(9-12)` → `+11`.
/// Обычные теги с пробелом вроде `(rune)` / `(augmented)` не трогаются.
pub(crate) fn strip_roll_annotations(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let chars: Vec<char> = s.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        if chars[i] == '(' && i > 0 && chars[i - 1].is_ascii_digit() {
            let mut j = i + 1;
            let mut has_digit = false;
            let mut only_roll_chars = true;
            while j < chars.len() && chars[j] != ')' {
                let c = chars[j];
                if c.is_ascii_digit() {
                    has_digit = true;
                } else if !matches!(c, '-' | '–' | '—' | '.' | ',' | ' ') {
                    only_roll_chars = false;
                    break;
                }
                j += 1;
            }
            if has_digit && only_roll_chars && j < chars.len() && chars[j] == ')' {
                i = j + 1;
                continue;
            }
        }
        out.push(chars[i]);
        i += 1;
    }
    out
}

pub(crate) fn extract_first_u32(s: &str) -> Option<u32> {
    let digits: String = s
        .chars()
        .skip_while(|c| !c.is_ascii_digit())
        .take_while(|c| c.is_ascii_digit())
        .collect();
    digits.parse::<u32>().ok()
}

pub(crate) fn extract_first_f64(s: &str) -> Option<f64> {
    let normalized = s.replace(',', ".");
    let mut num = String::new();
    let mut started = false;
    let mut has_dot = false;

    for ch in normalized.chars() {
        if ch.is_ascii_digit() {
            started = true;
            num.push(ch);
        } else if ch == '.' && started && !has_dot {
            has_dot = true;
            num.push('.');
        } else if started {
            break;
        }
    }

    if num.is_empty() {
        None
    } else {
        num.parse::<f64>().ok()
    }
}

fn parse_damage_range(s: &str) -> Option<DamageRange> {
    // Поддерживаем обычный дефис `-`, en-dash `–` и em-dash `—`
    let cleaned = s.replace(['–', '—'], "-");
    let mut nums: Vec<f64> = Vec::new();
    let mut buf = String::new();

    for ch in cleaned.chars() {
        if ch.is_ascii_digit() || ch == '.' {
            buf.push(ch);
        } else if !buf.is_empty() {
            if let Ok(v) = buf.parse::<f64>() {
                nums.push(v);
                if nums.len() == 2 {
                    break;
                }
            }
            buf.clear();
        }
    }
    if nums.len() < 2 && !buf.is_empty() {
        if let Ok(v) = buf.parse::<f64>() {
            nums.push(v);
        }
    }

    match nums.as_slice() {
        [min, max] => Some(DamageRange::new(*min, *max)),
        [single] => Some(DamageRange::new(*single, *single)),
        _ => None,
    }
}

/// Разбирает строку `Elemental Damage: 24-48 (augmented), 12-30 (cold)`.
/// Если указаны явные теги `(fire)` / `(cold)` / `(lightning)`, раскладывает сразу
/// по нужным стихиям; иначе возвращает безымянные диапазоны для fallback.
fn parse_elemental_summary_line(
    value: &str,
    stats: &mut WeaponStats,
    has_typed_elemental: &mut bool,
) -> Vec<DamageRange> {
    let mut untyped = Vec::new();
    for part in value.split(',') {
        let p = part.trim();
        let Some(range) = parse_damage_range(p) else {
            continue;
        };
        let lower = p.to_lowercase();
        if lower.contains("(fire)") || lower.contains("(огонь)") {
            if stats.fire.is_zero() {
                stats.fire = range;
            }
            *has_typed_elemental = true;
        } else if lower.contains("(cold)") || lower.contains("(холод)") {
            if stats.cold.is_zero() {
                stats.cold = range;
            }
            *has_typed_elemental = true;
        } else if lower.contains("(lightning)") || lower.contains("(молния)") {
            if stats.lightning.is_zero() {
                stats.lightning = range;
            }
            *has_typed_elemental = true;
        } else {
            untyped.push(range);
        }
    }
    untyped
}

pub(crate) fn count_sockets(value: &str) -> u32 {
    // В PoE2 сокеты обычно выглядят как `Sockets: S S` (или `S S S`).
    let count = value
        .split_whitespace()
        .flat_map(|token| token.split('-'))
        .filter(|part| {
            let p = part.trim();
            !p.is_empty() && matches!(p, "S" | "R" | "G" | "B" | "W" | "A" | "O" | "○")
        })
        .count() as u32;
    count
}

fn parse_local_inc_phys_pct(clean_mod: &str) -> Option<f64> {
    let lower = clean_mod.to_lowercase();

    // Отсеиваем глобальные формулировки, которые не меняют локальный урон оружия.
    let global_markers = [
        "with attacks",
        "при атаках",
        "to enemies",
        "по врагам",
        "if you",
        "если вы",
        "recently",
        "недавно",
        "per ",
    ];
    if global_markers.iter().any(|m| lower.contains(m)) {
        return None;
    }

    let is_en = lower.contains("% increased physical damage");
    let is_ru = lower.contains("% повышение физического урона")
        || lower.contains("% увеличение физического урона")
        || lower.contains("% увеличенный физический урон");

    if is_en || is_ru {
        extract_first_f64(clean_mod)
    } else {
        None
    }
}

fn parse_local_inc_aps_pct(clean_mod: &str) -> Option<f64> {
    let lower = clean_mod.to_lowercase();
    let global_markers = ["if you", "если вы", "recently", "недавно", "per ", "with this"];
    if global_markers.iter().any(|m| lower.contains(m)) {
        return None;
    }

    let is_en = lower.contains("% increased attack speed");
    let is_ru = lower.contains("% повышение скорости атаки")
        || lower.contains("% увеличение скорости атаки");

    if is_en || is_ru {
        extract_first_f64(clean_mod)
    } else {
        None
    }
}

fn parse_rune_line(clean_mod: &str) -> Option<DetectedRune> {
    let lower = clean_mod.to_lowercase();
    let mut rune = DetectedRune {
        description: clean_mod.to_string(),
        ..DetectedRune::default()
    };

    if let Some(pct) = parse_local_inc_phys_pct(clean_mod) {
        rune.inc_phys_pct = pct;
        return Some(rune);
    }

    if lower.starts_with("adds ") || lower.starts_with("добавляет ") {
        if let Some(range) = parse_flat_damage_mod(clean_mod) {
            if lower.contains("fire damage") || lower.contains("урона от огня") {
                rune.fire = range;
                return Some(rune);
            }
            if lower.contains("cold damage") || lower.contains("урона от холода") {
                rune.cold = range;
                return Some(rune);
            }
            if lower.contains("lightning damage") || lower.contains("урона от молнии") {
                rune.lightning = range;
                return Some(rune);
            }
            if lower.contains("chaos damage") || lower.contains("урона хаосом") {
                rune.chaos = range;
                return Some(rune);
            }
        }
    }

    Some(rune)
}

pub(crate) fn set_max_affixes(rarity: Rarity, affixes: &mut AffixCounts) {
    match rarity {
        Rarity::Rare => {
            affixes.max_prefixes = 3;
            affixes.max_suffixes = 3;
        }
        Rarity::Magic => {
            affixes.max_prefixes = 1;
            affixes.max_suffixes = 1;
        }
        _ => {
            affixes.max_prefixes = 0;
            affixes.max_suffixes = 0;
        }
    }
}

/// Подсчитывает количество префиксов и суффиксов по строкам заголовков Ctrl+Alt+C (`{ Prefix Modifier ... }`).
pub(crate) fn count_affix_header(line: &str, affixes: &mut AffixCounts) {
    let lower = line.to_lowercase();
    if lower.contains("implicit")
        || lower.contains("rune")
        || lower.contains("руна")
        || lower.contains("enchant")
        || lower.contains("зачарован")
        || lower.contains("собственное")
    {
        return;
    }
    if lower.contains("prefix modifier")
        || lower.contains("префикс")
        || (lower.starts_with("{ prefix") && !lower.contains("implicit"))
    {
        affixes.prefixes += 1;
        affixes.detected = true;
    } else if lower.contains("suffix modifier")
        || lower.contains("суффикс")
        || (lower.starts_with("{ suffix") && !lower.contains("implicit"))
    {
        affixes.suffixes += 1;
        affixes.detected = true;
    }
}

pub(crate) fn parse_flat_damage_mod(text: &str) -> Option<DamageRange> {
    let mut nums: Vec<f64> = Vec::new();
    let mut buf = String::new();
    for ch in text.chars() {
        if ch.is_ascii_digit() || ch == '.' {
            buf.push(ch);
        } else if !buf.is_empty() {
            if let Ok(v) = buf.parse::<f64>() {
                nums.push(v);
                if nums.len() == 2 {
                    break;
                }
            }
            buf.clear();
        }
    }
    if nums.len() < 2 && !buf.is_empty() {
        if let Ok(v) = buf.parse::<f64>() {
            nums.push(v);
        }
    }
    match nums.as_slice() {
        [min, max] => Some(DamageRange::new(*min, *max)),
        _ => None,
    }
}

/// Разбирает модификаторы жезлов, скипетров и посохов заклинателя (EN и RU).
fn apply_caster_or_minion_mod(clean: &str, caster: &mut CasterWeaponStats) {
    let lower = clean.to_lowercase();
    let Some(val) = extract_first_f64(clean) else {
        return;
    };

    // --- 1. Уровни умений приспешников и чар ---
    if lower.contains("level of all minion skills")
        || lower.contains("к уровню всех умений приспешников")
        || lower.contains("к уровню всех камней умений приспешников")
    {
        caster.minion_skill_levels = caster.minion_skill_levels.saturating_add(val.round() as u32);
        return;
    }

    let is_skill_level_mod = lower.contains("level of all")
        || lower.contains("к уровню всех умений")
        || lower.contains("к уровню всех камней умений");

    if is_skill_level_mod {
        let lvl = val.round() as u32;
        if lower.contains("cold") || lower.contains("холод") {
            caster.cold_skill_levels = caster.cold_skill_levels.saturating_add(lvl);
            return;
        }
        if lower.contains("fire") || lower.contains("огн") {
            caster.fire_skill_levels = caster.fire_skill_levels.saturating_add(lvl);
            return;
        }
        if lower.contains("lightning") || lower.contains("молни") {
            caster.lightning_skill_levels = caster.lightning_skill_levels.saturating_add(lvl);
            return;
        }
        if lower.contains("chaos") || lower.contains("хаос") {
            caster.chaos_skill_levels = caster.chaos_skill_levels.saturating_add(lvl);
            return;
        }
        if lower.contains("physical") || lower.contains("физи") {
            caster.phys_skill_levels = caster.phys_skill_levels.saturating_add(lvl);
            return;
        }
        if lower.contains("spell skills") || lower.contains("умений чар") {
            caster.spell_skill_levels = caster.spell_skill_levels.saturating_add(lvl);
            return;
        }
    }

    // --- 2. Союзники в присутствии и приспешники ---
    let is_presence_ally = lower.contains("allies in your presence")
        || lower.contains("союзники в вашем присутствии");
    let is_minion = lower.contains("minion") || lower.contains("приспешник");

    if is_presence_ally {
        // Плоский добавочный урон союзникам
        if let Some(range) = parse_flat_damage_mod(clean) {
            if (lower.contains("additional") || lower.contains("дополнительн"))
                && !lower.contains('%')
            {
                if lower.contains("physical") || lower.contains("физическ") {
                    caster.ally_added_phys = caster.ally_added_phys.add(&range);
                    return;
                }
                if lower.contains("fire") || lower.contains("огн") {
                    caster.ally_added_fire = caster.ally_added_fire.add(&range);
                    return;
                }
                if lower.contains("cold") || lower.contains("холод") {
                    caster.ally_added_cold = caster.ally_added_cold.add(&range);
                    return;
                }
                if lower.contains("lightning") || lower.contains("молни") {
                    caster.ally_added_lightning = caster.ally_added_lightning.add(&range);
                    return;
                }
                if lower.contains("chaos") || lower.contains("хаос") {
                    caster.ally_added_chaos = caster.ally_added_chaos.add(&range);
                    return;
                }
            }
        }

        // % от урона в виде дополнительного стихийного / хаос урона
        if (lower.contains("as extra") || lower.contains("в виде дополнительного урона"))
            && lower.contains('%')
        {
            if lower.contains("fire") || lower.contains("огн") {
                caster.ally_extra_fire_pct += val;
                return;
            }
            if lower.contains("cold") || lower.contains("холод") {
                caster.ally_extra_cold_pct += val;
                return;
            }
            if lower.contains("lightning") || lower.contains("молни") {
                caster.ally_extra_lightning_pct += val;
                return;
            }
            if lower.contains("chaos") || lower.contains("хаос") {
                caster.ally_extra_chaos_pct += val;
                return;
            }
        }

        if lower.contains("attack and cast speed") || lower.contains("атаки и сотворения чар") {
            caster.ally_inc_attack_speed_pct += val;
            caster.ally_inc_cast_speed_pct += val;
            return;
        }
        if lower.contains("attack speed") || lower.contains("скорость атаки") || lower.contains("скорости атаки") {
            caster.ally_inc_attack_speed_pct += val;
            return;
        }
        if lower.contains("cast speed") || lower.contains("скорость сотворения чар") || lower.contains("скорости сотворения чар") {
            caster.ally_inc_cast_speed_pct += val;
            return;
        }
        if lower.contains("critical damage bonus") || lower.contains("бонус критического урона") || lower.contains("бонусу крит") {
            caster.ally_crit_damage_bonus_pct += val;
            return;
        }
        if lower.contains("critical hit chance") || lower.contains("critical strike chance") || lower.contains("шанс крит") || lower.contains("шансу крит") {
            caster.ally_inc_crit_chance_pct += val;
            return;
        }
        if lower.contains("damage") || lower.contains("урон") {
            caster.ally_inc_damage_pct += val;
            return;
        }
    }

    if is_minion {
        if lower.contains("maximum life") || lower.contains("максимум здоровья") || lower.contains("максимуму здоровья") {
            caster.minion_inc_life_pct += val;
            return;
        }
        if lower.contains("attack and cast speed") || lower.contains("атаки и сотворения чар") {
            caster.ally_inc_attack_speed_pct += val;
            caster.ally_inc_cast_speed_pct += val;
            return;
        }
        if lower.contains("attack speed") || lower.contains("скорости атаки") {
            caster.ally_inc_attack_speed_pct += val;
            return;
        }
        if lower.contains("cast speed") || lower.contains("скорости сотворения чар") {
            caster.ally_inc_cast_speed_pct += val;
            return;
        }
        if lower.contains("critical damage bonus") || lower.contains("бонусу крит") {
            caster.ally_crit_damage_bonus_pct += val;
            return;
        }
        if lower.contains("critical hit chance") || lower.contains("critical strike chance") || lower.contains("шансу крит") {
            caster.ally_inc_crit_chance_pct += val;
            return;
        }
        if lower.contains("damage") || lower.contains("урон") {
            caster.minion_inc_damage_pct += val;
            return;
        }
    }

    // --- 3. Личные статы заклинателя (жезлы / посохи) ---
    if lower.contains("to maximum mana") || lower.contains("к максимуму маны") {
        if !lower.contains('%') {
            caster.flat_mana += val;
            return;
        }
    }
    if lower.contains("increased cast speed")
        || lower.contains("повышение скорости сотворения чар")
        || lower.contains("увеличение скорости сотворения чар")
    {
        caster.inc_cast_speed_pct += val;
        return;
    }
    if (lower.contains("critical damage bonus")
        || lower.contains("бонус критического урона")
        || lower.contains("бонуса критического урона")
        || lower.contains("бонусу крит"))
        && lower.contains('%')
    {
        caster.spell_crit_damage_bonus_pct += val;
        return;
    }
    if (lower.contains("critical hit chance for spells")
        || lower.contains("critical strike chance for spells")
        || lower.contains("шанса критического удара чарами")
        || (lower.contains("шанса крит") && lower.contains("чар")))
        && lower.contains('%')
    {
        caster.inc_spell_crit_chance_pct += val;
        return;
    }
    if (lower.contains("as extra") || lower.contains("в виде дополнительного урона"))
        && lower.contains('%')
    {
        caster.extra_damage_pct += val;
        if lower.contains("fire") || lower.contains("огн") {
            caster.extra_fire_pct += val;
        } else if lower.contains("cold") || lower.contains("холод") {
            caster.extra_cold_pct += val;
        } else if lower.contains("lightning") || lower.contains("молни") {
            caster.extra_lightning_pct += val;
        } else if lower.contains("chaos") || lower.contains("хаос") {
            caster.extra_chaos_pct += val;
        }
        return;
    }
    if lower.contains("increased spell physical damage")
        || lower.contains("физического урона от чар")
        || lower.contains("физического урона чар")
    {
        caster.inc_phys_spell_damage_pct += val;
        return;
    }
    if lower.contains("increased spell damage")
        || lower.contains("увеличение урона от чар")
        || lower.contains("повышение урона от чар")
    {
        caster.inc_spell_damage_pct += val;
        return;
    }
    if lower.contains("increased elemental damage")
        || lower.contains("увеличение урона от стихий")
        || lower.contains("повышение урона от стихий")
    {
        caster.inc_ele_damage_pct += val;
        return;
    }
    if lower.contains("increased fire damage")
        || lower.contains("увеличение урона от огня")
        || lower.contains("повышение урона от огня")
    {
        caster.inc_fire_damage_pct += val;
        return;
    }
    if lower.contains("increased cold damage")
        || lower.contains("увеличение урона от холода")
        || lower.contains("повышение урона от холода")
    {
        caster.inc_cold_damage_pct += val;
        return;
    }
    if lower.contains("increased lightning damage")
        || lower.contains("увеличение урона от молнии")
        || lower.contains("повышение урона от молнии")
    {
        caster.inc_lightning_damage_pct += val;
        return;
    }
    if lower.contains("increased chaos damage")
        || lower.contains("увеличение урона хаосом")
        || lower.contains("повышение урона хаосом")
    {
        caster.inc_chaos_damage_pct += val;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_english_rare_phys_weapon() {
        let sample = "\
Item Class: Quarterstaves
Rarity: Rare
Storm Spire
Gothic Quarterstaff
--------
Quality: +20% (augmented)
Physical Damage: 120-240 (augmented)
Critical Hit Chance: 10.00%
Attacks per Second: 1.40
--------
Requirements:
Level: 65
Dex: 84
Int: 84
--------
Sockets: S S
--------
Item Level: 78
--------
100% increased Physical Damage
Adds 15 to 25 Physical Damage
12% increased Attack Speed
";

        let stats = parse_poe2_weapon(sample).expect("should parse valid weapon");
        assert_eq!(stats.rarity, Rarity::Rare);
        assert_eq!(stats.name, "Storm Spire");
        assert_eq!(stats.base_type, "Gothic Quarterstaff");
        assert_eq!(stats.item_class, "Quarterstaves");
        assert_eq!(stats.quality, 20);
        assert_eq!(stats.sockets, 2);
        assert_eq!(stats.item_level, Some(78));
        assert_eq!(stats.physical, DamageRange::new(120.0, 240.0));
        assert!((stats.attacks_per_second - 1.40).abs() < 1e-6);
        assert!((stats.crit_chance - 10.0).abs() < 1e-6);
        assert!((stats.local_inc_phys_pct - 100.0).abs() < 1e-6);
        assert!((stats.local_inc_aps_pct - 12.0).abs() < 1e-6);
    }

    #[test]
    fn avoids_double_counting_elemental_summary_line() {
        let sample = "\
Item Class: Bows
Rarity: Rare
Gale Song
Dualstring Bow
--------
Physical Damage: 40-80
Fire Damage: 20-40 (augmented)
Cold Damage: 10-30 (augmented)
Elemental Damage: 20-40 (augmented), 10-30 (augmented)
Critical Hit Chance: 6.50%
Attacks per Second: 1.25
--------
Sockets: S S
--------
20% increased Physical Damage (rune)
";

        let stats = parse_poe2_weapon(sample).expect("should parse bow");
        assert_eq!(stats.fire, DamageRange::new(20.0, 40.0));
        assert_eq!(stats.cold, DamageRange::new(10.0, 30.0));
        assert!(stats.elemental_untyped.is_zero());
        assert!((stats.local_inc_phys_from_runes_pct - 20.0).abs() < 1e-6);
        assert_eq!(stats.detected_runes.len(), 1);
    }

    #[test]
    fn parses_ctrl_alt_c_advanced_format_and_rune_flats() {
        let sample = "\
Item Class: Bows
Rarity: Rare
Doom Fletcher
Expert Dualstring Bow
--------
Physical Damage: 50-100 (augmented)
Lightning Damage: 1-30 (augmented)
Critical Hit Chance: 5.00%
Attacks per Second: 1.20
--------
Sockets: S
--------
{ Rune }
Adds 1 to 30 Lightning Damage (rune)
--------
{ Prefix Modifier \"Tyrannical\" (Tier: 2) — Damage, Physical }
150(140-159)% increased Physical Damage
";

        let stats = parse_poe2_weapon(sample).expect("should parse advanced item text");
        assert_eq!(stats.lightning, DamageRange::new(1.0, 30.0));
        assert!((stats.local_inc_phys_pct - 150.0).abs() < 1e-6);
        assert_eq!(stats.detected_runes.len(), 1);
        assert_eq!(stats.detected_runes[0].lightning, DamageRange::new(1.0, 30.0));
    }

    #[test]
    fn parses_russian_client_weapon() {
        let sample = "\
Класс предмета: Одноручные булавы
Редкость: Редкий
Сокрушитель Грома
Тяжёлая булава
--------
Качество: +15% (augmented)
Физический урон: 60-110 (augmented)
Урон от огня: 15-30 (augmented)
Шанс критического удара: 5.00%
Атак в секунду: 1.30
--------
Гнёзда: S S
--------
Уровень предмета: 62
--------
80% увеличение физического урона
10% повышение скорости атаки
";

        let stats = parse_poe2_weapon(sample).expect("should parse RU weapon");
        assert_eq!(stats.rarity, Rarity::Rare);
        assert_eq!(stats.name, "Сокрушитель Грома");
        assert_eq!(stats.quality, 15);
        assert_eq!(stats.sockets, 2);
        assert_eq!(stats.physical, DamageRange::new(60.0, 110.0));
        assert_eq!(stats.fire, DamageRange::new(15.0, 30.0));
        assert!((stats.local_inc_phys_pct - 80.0).abs() < 1e-6);
        assert!((stats.local_inc_aps_pct - 10.0).abs() < 1e-6);
        assert!((stats.attacks_per_second - 1.30).abs() < 1e-6);
    }

    #[test]
    fn rejects_non_weapon_items() {
        let ring = "\
Item Class: Rings
Rarity: Rare
Sol Band
Ruby Ring
--------
Item Level: 75
--------
+30 to Maximum Life
+25% to Fire Resistance
";
        assert_eq!(parse_poe2_weapon(ring), Err(ParseError::NotAWeapon));
        assert_eq!(parse_poe2_weapon("just random text"), Err(ParseError::NotPoeItem));
    }

    #[test]
    fn uses_untyped_elemental_summary_when_no_individual_lines() {
        let sample = "\
Item Class: Spears
Rarity: Rare
Viper Point
Winged Spear
--------
Physical Damage: 20-40
Elemental Damage: 10-20 (augmented), 15-25 (augmented)
Attacks per Second: 1.50
";
        let stats = parse_poe2_weapon(sample).expect("should parse spear");
        assert_eq!(stats.elemental_untyped, DamageRange::new(25.0, 45.0));
    }

    #[test]
    fn parses_real_ru_ctrl_alt_c_bow_with_storm_rune() {
        let sample = "\
Класс предмета: Луки
Редкость: Редкий
Почётный искуситель
Лук культиста
--------
Качество: +2% (augmented)
Физический урон: 31-53 (augmented)
Урон от стихий: 5-9 (fire), 11-22 (cold), 1-20 (lightning)
Урон хаосом: 7-19 (augmented)
Шанс крит. попадания: 6.50%
Атак в секунду: 1.29 (augmented)
--------
Требуется: Уровень 33, 60 Ловк
--------
Гнёзда: S
--------
Уровень предмета: 33
--------
{ Rune }
Добавляет от 1 до 20 урона от молнии (rune)
--------
{ Prefix Modifier \"Почтенный\" (Tier: 3) }
Добавляет от 5(4-6) до 9(7-10) урона от огня
Добавляет от 11(11-15) до 22(17-24) урона от холода
40(40-49)% увеличение физического урона
+11(9-12) к ловкости
7% повышение скорости атаки
";
        let stats = parse_poe2_weapon(sample).expect("should parse RU Ctrl+Alt+C bow");
        assert_eq!(stats.name, "Почётный искуситель");
        assert_eq!(stats.base_type, "Лук культиста");
        assert_eq!(stats.quality, 2);
        assert_eq!(stats.sockets, 1);
        assert!((stats.crit_chance - 6.50).abs() < 1e-6);
        assert!((stats.attacks_per_second - 1.29).abs() < 1e-6);
        assert_eq!(stats.fire, DamageRange::new(5.0, 9.0));
        assert_eq!(stats.cold, DamageRange::new(11.0, 22.0));
        assert_eq!(stats.lightning, DamageRange::new(1.0, 20.0));
        assert_eq!(stats.chaos, DamageRange::new(7.0, 19.0));
        assert_eq!(stats.detected_runes.len(), 1);
        assert_eq!(stats.detected_runes[0].lightning, DamageRange::new(1.0, 20.0));
        assert!((stats.local_inc_phys_pct - 40.0).abs() < 1e-6);
        assert!((stats.local_inc_aps_pct - 7.0).abs() < 1e-6);
        assert!(
            !stats.mods.iter().any(|m| m.starts_with("Требуется:")),
            "requirements line must not leak into mods: {:?}",
            stats.mods
        );
        assert!(stats.affixes.detected);
        assert_eq!(stats.affixes.prefixes, 1);
        assert_eq!(stats.affixes.max_prefixes, 3);
    }

    #[test]
    fn counts_prefixes_and_suffixes_from_ctrl_alt_c() {
        let sample = "\
Item Class: Bows
Rarity: Rare
Night Piercer
Dualstring Bow
--------
Physical Damage: 80-140
Attacks per Second: 1.30
--------
{ Implicit Modifier }
+10% to Fire Resistance (implicit)
{ Rune }
Adds 1 to 20 Lightning Damage (rune)
{ Prefix Modifier \"Flaring\" (Tier: 1) }
Adds 20 to 35 Physical Damage
{ Prefix Modifier \"Merciless\" (Tier: 1) }
170% increased Physical Damage
{ Suffix Modifier \"of Skill\" (Tier: 2) }
+25 to Dexterity
{ Suffix Modifier \"of Celebration\" (Tier: 1) }
14% increased Attack Speed
";
        let stats = parse_poe2_weapon(sample).expect("should parse bow with affixes");
        assert!(stats.affixes.detected);
        assert_eq!(stats.affixes.prefixes, 2);
        assert_eq!(stats.affixes.suffixes, 2);
        assert_eq!(stats.affixes.max_prefixes, 3);
        assert_eq!(stats.affixes.max_suffixes, 3);
    }

    #[test]
    fn parses_ru_sceptre_with_spirit_and_presence_mods() {
        let sample = "\
Класс предмета: Скипетры
Редкость: Редкий
Скипетр Костей
Гремящий скипетр
--------
Дух: 142 (augmented)
--------
Требуется: Уровень 36, 48 Инт
--------
Дарует умение: Уровень 10 Скелет-воин
--------
{ Префикс \"Повелителя\" }
+2 к уровню всех умений приспешников
{ Префикс \"Жара\" }
Союзники в вашем присутствии наносят дополнительно от 8 до 15 урона от огня к атакам
{ Суффикс \"вождя\" }
Союзники в вашем присутствии наносят увеличенный на 38% урон
Союзники в вашем присутствии имеют повышение скорости атаки на 14%
";
        let stats = parse_poe2_weapon(sample).expect("should parse RU sceptre");
        assert_eq!(stats.kind, WeaponKind::Sceptre);
        assert!((stats.caster.spirit - 142.0).abs() < 1e-6);
        assert!(stats.caster.grants_skeletal_warrior);
        assert_eq!(stats.caster.minion_skill_levels, 2);
        assert!((stats.caster.ally_inc_damage_pct - 38.0).abs() < 1e-6);
        assert!((stats.caster.ally_inc_attack_speed_pct - 14.0).abs() < 1e-6);
        assert_eq!(stats.caster.ally_added_fire, DamageRange::new(8.0, 15.0));
        assert!(stats.affixes.detected);
        assert_eq!(stats.affixes.prefixes, 2);
        assert_eq!(stats.affixes.suffixes, 1);
    }

    #[test]
    fn parses_ru_wand_with_spell_and_minion_mods() {
        let sample = "\
Класс предмета: Жезлы
Редкость: Редкий
Зов Бездны
Костяной жезл
--------
Уровень предмета: 52
--------
54% увеличение урона от чар
18% повышение скорости сотворения чар
+3 к уровню всех умений приспешников
+2 к уровню всех умений чар
+65 к максимуму маны
";
        let stats = parse_poe2_weapon(sample).expect("should parse RU wand");
        assert_eq!(stats.kind, WeaponKind::Wand);
        assert!((stats.caster.inc_spell_damage_pct - 54.0).abs() < 1e-6);
        assert!((stats.caster.inc_cast_speed_pct - 18.0).abs() < 1e-6);
        assert_eq!(stats.caster.minion_skill_levels, 3);
        assert_eq!(stats.caster.spell_skill_levels, 2);
        assert!((stats.caster.flat_mana - 65.0).abs() < 1e-6);
    }

    #[test]
    fn parses_ru_cold_staff_with_element_levels_extra_cold_and_crit_bonus() {
        let sample = "\
Класс предмета: Посохи
Редкость: Редкий
Ледяной шепот
Морозный посох
--------
Требуется: Уровень 52, 118 Инт
--------
Уровень предмета: 64
--------
Дарует умение: Осколки льда (Уровень 14)
--------
84% повышение урона от холода
42% увеличение урона от чар
22% повышение скорости сотворения чар
+3 к уровню всех умений чар холода
Получите 18% урона в виде дополнительного урона от холода
35% увеличение бонуса критического урона чар
+82 к максимуму маны
";
        let stats = parse_poe2_weapon(sample).expect("should parse RU cold staff");
        assert_eq!(stats.kind, WeaponKind::Staff);
        assert_eq!(stats.caster.cold_skill_levels, 3);
        assert_eq!(stats.caster.spell_skill_levels, 0);
        assert!((stats.caster.inc_cold_damage_pct - 84.0).abs() < 1e-6);
        assert!((stats.caster.inc_spell_damage_pct - 42.0).abs() < 1e-6);
        assert!((stats.caster.inc_cast_speed_pct - 22.0).abs() < 1e-6);
        assert!((stats.caster.extra_cold_pct - 18.0).abs() < 1e-6);
        assert!((stats.caster.extra_damage_pct - 18.0).abs() < 1e-6);
        assert!((stats.caster.spell_crit_damage_bonus_pct - 35.0).abs() < 1e-6);
        assert!((stats.caster.flat_mana - 82.0).abs() < 1e-6);
    }

    #[test]
    fn parses_en_lightning_staff_separating_universal_and_element_levels() {
        let sample = "\
Item Class: Staves
Rarity: Rare
Storm Conduit
Voltaic Staff
--------
Item Level: 75
--------
+4 to Level of all Lightning Spell Skills
+2 to Level of all Spell Skills
60% increased Spell Damage
25% increased Critical Hit Chance for Spells
Gain 15% of Damage as Extra Cold Damage
";
        let stats = parse_poe2_weapon(sample).expect("should parse EN lightning staff");
        assert_eq!(stats.kind, WeaponKind::Staff);
        assert_eq!(stats.caster.lightning_skill_levels, 4);
        assert_eq!(stats.caster.spell_skill_levels, 2);
        assert!((stats.caster.inc_spell_damage_pct - 60.0).abs() < 1e-6);
        assert!((stats.caster.inc_spell_crit_chance_pct - 25.0).abs() < 1e-6);
        assert!((stats.caster.extra_cold_pct - 15.0).abs() < 1e-6);
    }
}
