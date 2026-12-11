/**
 * Some number inputs used to bind with plain x-model, which stores strings,
 * and calendars saved that way still exist. The season generator adds several
 * of these values ("91" + "0" -> "910"), so turn them back into numbers
 * whenever calendar data reaches the store.
 */

function toNumber(value) {
    if (typeof value !== 'string' || value.trim() === '') {
        return value;
    }

    const number = Number(value);
    return Number.isFinite(number) ? number : value;
}

function normalizeKeys(object, keys) {
    if (!object || typeof object !== 'object') {
        return;
    }

    for (const key of keys) {
        if (key in object) {
            object[key] = toNumber(object[key]);
        }
    }
}

function normalizeSeasonTime(season) {
    normalizeKeys(season?.time?.sunrise, ['hour', 'minute']);
    normalizeKeys(season?.time?.sunset, ['hour', 'minute']);
}

export function normalizeStaticDataNumbers(static_data) {
    if (!static_data || typeof static_data !== 'object') {
        return static_data;
    }

    const seasons = static_data.seasons;

    for (const season of seasons?.data ?? []) {
        normalizeKeys(season, ['duration', 'transition_length']);
        normalizeSeasonTime(season);
    }

    for (const location of seasons?.locations ?? []) {
        for (const season of location?.seasons ?? []) {
            normalizeSeasonTime(season);
        }
    }

    normalizeKeys(seasons?.global_settings, ['season_offset', 'weather_offset', 'seed']);

    for (const cycle of static_data.cycles?.data ?? []) {
        normalizeKeys(cycle, ['length', 'offset']);
    }

    for (const moon of static_data.moons ?? []) {
        normalizeKeys(moon, ['cycle', 'shift']);
    }

    return static_data;
}
