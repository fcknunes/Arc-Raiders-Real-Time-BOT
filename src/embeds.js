import path from 'node:path';
import { AttachmentBuilder, EmbedBuilder } from 'discord.js';
import { displayConditionName, displayMapName } from './arc-conditions.js';

const IMAGES_DIR = path.resolve(process.cwd(), 'Imagens');
export const DISCORD_ICON_DISK_FILENAME = 'Ícone Discord.jpg';
export const DISCORD_ICON_ATTACHMENT_NAME = 'icone-discord.jpg';
export const DISCORD_ICON_PATH = path.join(IMAGES_DIR, DISCORD_ICON_DISK_FILENAME);

export const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

export const TIMEZONE_LABELS = {
  'America/Sao_Paulo': 'Brasília',
  'Europe/Lisbon': 'Portugal'
};

export const CUSTOM_EMOJIS = {
  blue: '<:evento_azul:1539679519575646248>',
  white: '<:evento_branco:1539680472878153829>',
  red: '<:evento_vermelho:1541097559274033213>',
  purple: '<:evento_roxo:1539700708675297341>'
};

const REGION_ORDER = [
  'north-america',
  'europe',
  'east-asia',
  'brazil',
  'oceania'
];

const REGION_LABELS = {
  'north-america': 'América do Norte',
  europe: 'Europa',
  'east-asia': 'Ásia',
  brazil: 'América do Sul',
  oceania: 'Oceania'
};

export const SERVER_THEMES = {
  // Fury
  '1322877367747612755': {
    activeEmoji: CUSTOM_EMOJIS.red,
    inactiveEmoji: CUSTOM_EMOJIS.white,
    color: 0xef4444
  },
  // Paladino
  '1473819968964661460': {
    activeEmoji: CUSTOM_EMOJIS.purple,
    inactiveEmoji: CUSTOM_EMOJIS.white,
    color: 0x9333ea
  },
  // Joga y Joga
  '1439986927108624598': {
    activeEmoji: CUSTOM_EMOJIS.blue,
    inactiveEmoji: CUSTOM_EMOJIS.white,
    color: 0x1d4ed8
  },
  // Novo servidor (sem cor personalizada por enquanto, apenas América do Sul)
  '1412423356593995819': {
    activeEmoji: CUSTOM_EMOJIS.blue,
    inactiveEmoji: CUSTOM_EMOJIS.white,
    color: 0x1d4ed8,
    onlyRegions: ['brazil']
  },
  default: {
    activeEmoji: CUSTOM_EMOJIS.blue,
    inactiveEmoji: CUSTOM_EMOJIS.white,
    color: 0x1d4ed8
  }
};

export function getServerTheme(guildId, override = {}) {
  const base = (guildId && SERVER_THEMES[guildId]) || SERVER_THEMES.default;
  return {
    ...base,
    ...override
  };
}

function formatConditionLabel(rawName) {
  const translated = displayConditionName(rawName || '');
  return translated
    .replace(/Cegueira da Neve/gi, 'Cegueira Na Neve')
    .replace(/Bunker Escondido/gi, 'Casamata Escondida')
    .replace(/Floração Fartas?/gi, 'Flores Fartas');
}

function joinWithAnd(items) {
  if (items.length <= 1) return items[0] || '';
  if (items.length === 2) return `${items[0]} e ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

function extractEntryEvents(entry) {
  if (!entry) return [];
  const rawList = Array.isArray(entry.events)
    ? entry.events
    : entry.event
      ? [entry.event]
      : [];

  const uniqueNames = [];
  for (const item of rawList) {
    const label = formatConditionLabel(
      typeof item === 'string' ? item : item?.conditionName || item?.name || ''
    );
    if (label && !uniqueNames.includes(label)) {
      uniqueNames.push(label);
    }
  }
  return uniqueNames;
}

function resolveTimezone(timezone) {
  return TIMEZONE_LABELS[timezone] ? timezone : DEFAULT_TIMEZONE;
}

function formatClock(timestamp, timezone) {
  const tz = resolveTimezone(timezone);
  const locale = tz === 'Europe/Lisbon' ? 'pt-PT' : 'pt-BR';
  return new Intl.DateTimeFormat(locale, {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit'
  }).format(timestamp);
}

function formatUpcomingLine(ev) {
  const mapName = displayMapName(ev.mapDisplayName || ev.map || '');
  const condName = formatConditionLabel(ev.conditionName || '');
  return `• **${mapName}** — ${condName}`;
}

function getRegionSortIndex(region) {
  const idx = REGION_ORDER.indexOf(region);
  return idx === -1 ? REGION_ORDER.length : idx;
}

export function buildDiscordIconAttachment() {
  return new AttachmentBuilder(DISCORD_ICON_PATH, { name: DISCORD_ICON_ATTACHMENT_NAME });
}

export function buildOfficialIconAttachment() {
  return buildDiscordIconAttachment();
}

export function conditionsEmbed(data, options = {}) {
  const {
    guildId = null,
    timezone = DEFAULT_TIMEZONE,
    themeOverride = {},
    useAttachment = true
  } = options;

  const theme = getServerTheme(guildId, themeOverride);
  const tz = resolveTimezone(timezone);
  const tzLabel = TIMEZONE_LABELS[tz];
  const now = Date.now();

  const normalizedMaps = (data.mapStatus || []).map((entry) => ({
    label: entry.label,
    conditions: extractEntryEvents(entry)
  }));

  const activeLines = normalizedMaps
    .filter(({ conditions }) => conditions.length > 0)
    .map(({ label, conditions }) => `${theme.activeEmoji} **${label}** — ${joinWithAnd(conditions)}`);

  const inactiveLines = normalizedMaps
    .filter(({ conditions }) => conditions.length === 0)
    .map(({ label }) => `${theme.inactiveEmoji} **${label}**`);

  const upcomingLines = (data.upcoming || [])
    .slice(0, 5)
    .map((ev) => formatUpcomingLine(ev));

  const upcomingText = upcomingLines.join('\n') || 'Nenhuma condição futura listada.';
  const upcomingWithSource = `${upcomingText}\n\nFonte: [Arc Raiders - Site Oficial](https://arcraiders.com/map-conditions)`;

  const embed = new EmbedBuilder()
    .setColor(theme.color)
    .setTitle(`ARC RAIDERS — ${REGION_LABELS[data.region] || data.regionLabel || data.region}`)
    .addFields(
      {
        name: 'Eventos ativos',
        value: activeLines.join('\n') || 'Nenhum evento ativo.',
        inline: false
      },
      {
        name: 'Sem eventos',
        value: inactiveLines.join('\n') || 'Todos os mapas têm eventos ativos.',
        inline: false
      },
      {
        name: 'Próximas condições',
        value: upcomingWithSource,
        inline: false
      }
    )
    .setFooter({
      text: `Atualizado às ${formatClock(data.fetchedAt || now, tz)} (${tzLabel}) • Atualiza a cada 5 min • BOT criado por: @fcknunes`
    });

  if (useAttachment) {
    embed.setThumbnail(`attachment://${DISCORD_ICON_ATTACHMENT_NAME}`);
  }

  return embed;
}

export function conditionsEmbeds(allData, options = {}) {
  const { guildId = null, ignoreRegionFilter = false } = options;
  const theme = getServerTheme(guildId);

  let filteredData = [...allData];
  if (!ignoreRegionFilter && Array.isArray(theme.onlyRegions) && theme.onlyRegions.length > 0) {
    const allowed = filteredData.filter((d) => theme.onlyRegions.includes(d.region));
    if (allowed.length > 0) {
      filteredData = allowed;
    }
  }

  const orderedData = filteredData.sort(
    (a, b) => getRegionSortIndex(a.region) - getRegionSortIndex(b.region)
  );
  return orderedData.map((data) => conditionsEmbed(data, options));
}