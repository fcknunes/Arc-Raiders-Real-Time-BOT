import path from 'node:path';
import { AttachmentBuilder, EmbedBuilder } from 'discord.js';
import { displayConditionName, displayMapName } from './arc-conditions.js';

const IMAGES_DIR = path.resolve(process.cwd(), 'Imagens');
export const OFFICIAL_ICON_DISK_FILENAME = 'Ícone Oficial.jpg';
export const OFFICIAL_ICON_ATTACHMENT_NAME = 'icone-oficial.jpg';
export const OFFICIAL_ICON_PATH = path.join(IMAGES_DIR, OFFICIAL_ICON_DISK_FILENAME);

export const CUSTOM_EMOJIS = {
  blue: '<:evento_azul:1539679519575646248>',
  white: '<:evento_branco:1539680472878153829>',
  red: '<:evento_vermelho:1541097559274033213>',
  purple: '<:evento_roxo:1539700708675297341>'
};

const REGION_LABELS = {
  oceania: 'Oceânia',
  europe: 'Europa',
  brazil: 'América do Sul',
  'north-america': 'América do Norte',
  'east-asia': 'Ásia'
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

function formatClock(timestamp) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit'
  }).format(timestamp);
}

function formatRemainingLabel(remainingText, endTimestamp, nowTimestamp) {
  if (remainingText && remainingText.trim()) {
    return `(termina em ${remainingText.trim()})`;
  }
  if (endTimestamp && endTimestamp > nowTimestamp) {
    const mins = Math.max(1, Math.round((endTimestamp - nowTimestamp) / 60000));
    return `(termina em ${mins} min)`;
  }
  return '';
}

function formatUpcomingLine(ev, nowTimestamp) {
  const mapName = displayMapName(ev.mapDisplayName || ev.map || '');
  const condName = displayConditionName(ev.conditionName || '');

  let prefix = '';
  if (ev.startsAt && ev.startsAt > nowTimestamp) {
    const diffMins = Math.max(1, Math.round((ev.startsAt - nowTimestamp) / 60000));
    if (diffMins >= 60) {
      const h = Math.floor(diffMins / 60);
      const m = diffMins % 60;
      prefix = m > 0 ? `Em ${h}h ${m}min — ` : `Em ${h}h — `;
    } else {
      prefix = `Em ${diffMins} min — `;
    }
  } else if (ev.timeWindow) {
    prefix = `${ev.timeWindow} — `;
  }

  return `• ${prefix}**${condName}** · ${mapName}`;
}

export function buildOfficialIconAttachment() {
  return new AttachmentBuilder(OFFICIAL_ICON_PATH, { name: OFFICIAL_ICON_ATTACHMENT_NAME });
}

export function conditionsEmbed(data, options = {}) {
  const { guildId = null, themeOverride = {}, useAttachment = true } = options;
  const theme = getServerTheme(guildId, themeOverride);
  const now = Date.now();

  const activeLines = (data.mapStatus || [])
    .filter(({ event }) => event)
    .map(({ label, event }) => {
      const suffix = formatRemainingLabel(event.remainingText, event.end, now);
      const spacing = suffix ? ` ${suffix}` : '';
      return `${theme.activeEmoji} **${label}** — ${displayConditionName(event.conditionName)}${spacing}`;
    });

  const inactiveLines = (data.mapStatus || [])
    .filter(({ event }) => !event)
    .map(({ label }) => `${theme.inactiveEmoji} **${label}**`);

  const upcomingLines = (data.upcoming || [])
    .slice(0, 5)
    .map((ev) => formatUpcomingLine(ev, now));

  const embed = new EmbedBuilder()
    .setColor(theme.color)
    .setTitle(`ARC RAIDERS — ${REGION_LABELS[data.region] || data.regionLabel || data.region}`)
    .setDescription('Fonte: [Arc Raiders - Site Oficial](https://arcraiders.com/map-conditions)')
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
        value: upcomingLines.join('\n') || 'Nenhuma condição futura listada.',
        inline: false
      }
    )
    .setFooter({
      text: `Atualizado às ${formatClock(data.fetchedAt || now)} • Atualiza a cada 5 min • BOT criado por: Nunes`
    });

  if (useAttachment) {
    embed.setThumbnail(`attachment://${OFFICIAL_ICON_ATTACHMENT_NAME}`);
  }

  return embed;
}

export function conditionsEmbeds(allData, options = {}) {
  return allData.map((data) => conditionsEmbed(data, options));
}