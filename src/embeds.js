import { EmbedBuilder } from 'discord.js';
import { displayConditionName, displayMapName } from './arc-conditions.js';

const REGION_LABELS = {
  oceania: 'Oceânia',
  europe: 'Europa',
  brazil: 'América do Sul',
  'north-america': 'América do Norte',
  'east-asia': 'Ásia'
};

function formatClock(timestamp) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit'
  }).format(timestamp);
}

export function conditionsEmbed(data) {
  const activeLines = data.mapStatus
    .filter(({ event }) => event)
    .map(({ label, event }) => {
      const extra = event.remainingText ? ` • Resta ${event.remainingText}` : '';
      return `🟢 **${label}** — ${displayConditionName(event.conditionName)}${extra}`;
    });

  const inactiveLines = data.mapStatus
    .filter(({ event }) => !event)
    .map(({ label }) => `⚪ **${label}**`);

  const upcomingLines = (data.upcoming || []).slice(0, 5).map(
    (ev) => `• **${displayConditionName(ev.conditionName)}** · ${displayMapName(ev.mapDisplayName)}`
  );

  return new EmbedBuilder()
    .setColor(0x00ae86)
    .setTitle(`ARC RAIDERS — ${REGION_LABELS[data.region] || data.region}`)
    .setDescription('Fonte oficial: [arcraiders.com/map-conditions](https://arcraiders.com/map-conditions)')
    .addFields(
      { name: 'Eventos ativos', value: activeLines.join('\n') || 'Nenhum evento ativo.', inline: false },
      { name: 'Sem eventos', value: inactiveLines.join('\n') || 'Todos os mapas têm eventos ativos.', inline: false },
      { name: 'Próximas condições', value: upcomingLines.join('\n') || 'Nenhuma condição futura listada.', inline: false }
    )
    .setFooter({ text: `Atualizado às ${formatClock(data.fetchedAt)} (São Paulo) • Atualiza a cada 5 min` });
}

export function conditionsEmbeds(allData) {
  return allData.map((data) => conditionsEmbed(data));
}