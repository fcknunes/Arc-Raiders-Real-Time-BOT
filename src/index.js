import 'dotenv/config';
import http from 'node:http';
import {
  ChannelType,
  Client,
  Events,
  GatewayIntentBits,
  MessageFlags,
  Options,
  PermissionFlagsBits
} from 'discord.js';
import { getAllConditions, getConditions } from './arc-conditions.js';
import {
  buildDiscordIconAttachment,
  conditionsEmbeds,
  DEFAULT_TIMEZONE,
  TIMEZONE_LABELS
} from './embeds.js';
import { COMMANDS } from './commands.js';
import { readGuildSettings, writeGuildSettings } from './guild-settings.js';

const { DISCORD_TOKEN } = process.env;
if (!DISCORD_TOKEN) {
  throw new Error('Defina a variável de ambiente DISCORD_TOKEN.');
}

// Servidor HTTP necessário para o Web Service gratuito do Render e para o ping do UptimeRobot
const PORT = process.env.PORT || 3000;
http
  .createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bot ARC Raiders online!');
  })
  .listen(PORT, () => {
    console.log(`Servidor HTTP ativo na porta ${PORT}`);
  });

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
  makeCache: Options.cacheWithLimits({
    MessageManager: 10,
    GuildMemberManager: 0,
    UserManager: 5,
    PresenceManager: 0,
    ReactionManager: 0,
    GuildEmojiManager: 0
  })
});

let guildSettings = {};
let isRefreshing = false;

async function refreshStatus(guildId, setting, allData) {
  if (!setting?.channelId) return;
  const channel = await client.channels.fetch(setting.channelId);
  if (!channel || channel.type !== ChannelType.GuildText) {
    throw new Error('Canal configurado inválido ou sem permissão de acesso.');
  }

  const timezone = setting.timezone || DEFAULT_TIMEZONE;
  const embeds = conditionsEmbeds(allData ?? (await getAllConditions()), {
    guildId,
    timezone,
    useAttachment: true
  });

  if (setting.messageId) {
    try {
      const message = await channel.messages.fetch(setting.messageId);
      // Na edição não precisa reenviar o arquivo de anexo: o Discord mantém a thumbnail existente
      await message.edit({ embeds });
      return;
    } catch (editErr) {
      console.warn(
        `Não foi possível editar a mensagem ${setting.messageId} no servidor ${guildId} (${editErr.message}); enviando nova.`
      );
    }
  }

  const created = await channel.send({
    embeds,
    files: [buildDiscordIconAttachment()]
  });
  guildSettings[guildId] = { ...setting, timezone, messageId: created.id };
  await writeGuildSettings(guildSettings);
}

async function refreshAllStatuses() {
  if (isRefreshing) return;
  const entries = Object.entries(guildSettings);
  if (!entries.length) return;

  isRefreshing = true;
  try {
    const allData = await getAllConditions();
    for (const [guildId, setting] of entries) {
      try {
        await refreshStatus(guildId, setting, allData);
      } catch (err) {
        console.error(`Erro ao atualizar painel do servidor ${guildId}:`, err);
      }
    }
  } finally {
    isRefreshing = false;
    if (global.gc) {
      global.gc();
    }
  }
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Bot online como ${readyClient.user.tag}`);

  for (const guild of readyClient.guilds.cache.values()) {
    try {
      await guild.commands.set(COMMANDS);
    } catch (err) {
      console.error(`Falha ao registrar comandos em ${guild.name}:`, err.message);
    }
  }

  guildSettings = await readGuildSettings();
  console.log('Servidores configurados carregados:', Object.keys(guildSettings));
  await refreshAllStatuses();

  setInterval(() => {
    refreshAllStatuses().catch((err) => console.error('Erro no ciclo de atualização:', err));
  }, 5 * 60 * 1000);
});

client.on(Events.GuildCreate, async (guild) => {
  try {
    await guild.commands.set(COMMANDS);
  } catch (err) {
    console.error(`Falha ao registrar comandos em ${guild.name}:`, err.message);
  }
});

client.on(Events.GuildDelete, async (guild) => {
  if (!guildSettings[guild.id]) return;
  delete guildSettings[guild.id];
  await writeGuildSettings(guildSettings);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (!interaction.guildId) {
    return interaction.reply({
      content: 'Use este comando dentro de um servidor.',
      flags: MessageFlags.Ephemeral
    });
  }

  if (interaction.commandName === 'configurar') {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: 'Você precisa da permissão **Gerenciar servidor**.',
        flags: MessageFlags.Ephemeral
      });
    }
    const channel = interaction.options.getChannel('canal', true);
    const chosenTimezone =
      interaction.options.getString('horario') ||
      guildSettings[interaction.guildId]?.timezone ||
      DEFAULT_TIMEZONE;

    guildSettings[interaction.guildId] = {
      ...guildSettings[interaction.guildId],
      channelId: channel.id,
      timezone: chosenTimezone,
      messageId: null
    };
    await writeGuildSettings(guildSettings);
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      await refreshStatus(interaction.guildId, guildSettings[interaction.guildId]);
      const tzName = TIMEZONE_LABELS[chosenTimezone] || 'Brasília';
      return interaction.editReply(`Painel configurado em ${channel} com horário de **${tzName}**.`);
    } catch (err) {
      console.error('Erro detalhado ao criar painel:', err);
      return interaction.editReply(`Erro ao criar painel: ${err.message}`);
    }
  }

  const selectedRegion = interaction.options.getString('regiao');
  const selectedTimezone =
    interaction.options.getString('horario') ||
    guildSettings[interaction.guildId]?.timezone ||
    DEFAULT_TIMEZONE;

  await interaction.deferReply();

  try {
    let allData = selectedRegion ? [await getConditions(selectedRegion)] : await getAllConditions();

    if (interaction.commandName === 'mapa') {
      const requested = interaction.options.getString('nome', true).toLowerCase();
      allData = allData
        .map((d) => ({
          ...d,
          mapStatus: d.mapStatus.filter((m) => `${m.map} ${m.label}`.toLowerCase().includes(requested))
        }))
        .filter((d) => d.mapStatus.length > 0);

      if (!allData.length) {
        throw new Error('Mapa não encontrado. Tente algo como "Espaçoporto" ou "Cidade Soterrada".');
      }
    }

    await interaction.editReply({
      embeds: conditionsEmbeds(allData, {
        guildId: interaction.guildId,
        timezone: selectedTimezone,
        ignoreRegionFilter: Boolean(selectedRegion),
        useAttachment: true
      }),
      files: [buildDiscordIconAttachment()]
    });
  } catch (err) {
    console.error('Erro detalhado ao buscar condições:', err);
    await interaction.editReply(`Erro ao buscar condições: ${err.message}`);
  }
});

client.login(DISCORD_TOKEN);