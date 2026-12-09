import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

const REGION_CHOICES = [
  { name: 'América do Norte', value: 'north-america' },
  { name: 'Europa', value: 'europe' },
  { name: 'Ásia', value: 'east-asia' },
  { name: 'América do Sul', value: 'brazil' },
  { name: 'Oceania', value: 'oceania' }
];

const TIMEZONE_CHOICES = [
  { name: 'Brasil (Horário de Brasília)', value: 'America/Sao_Paulo' },
  { name: 'Portugal (Horário de Lisboa)', value: 'Europe/Lisbon' }
];

export const COMMANDS = [
  new SlashCommandBuilder()
    .setName('configurar')
    .setDescription('Configura o painel automático de condições de mapa no servidor.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addChannelOption((option) =>
      option
        .setName('canal')
        .setDescription('Canal de texto onde o painel será enviado e atualizado.')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('horario')
        .setDescription('Escolha o horário que será exibido neste servidor (Brasil ou Portugal).')
        .addChoices(...TIMEZONE_CHOICES)
        .setRequired(true)
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('condicoes')
    .setDescription('Mostra as condições atuais e próximas dos mapas do ARC Raiders.')
    .addStringOption((option) =>
      option
        .setName('regiao')
        .setDescription('Filtrar por uma região específica.')
        .addChoices(...REGION_CHOICES)
        .setRequired(false)
    )
    .addStringOption((option) =>
      option
        .setName('horario')
        .setDescription('Fuso horário exibido (usa o configurado no servidor se omitido).')
        .addChoices(...TIMEZONE_CHOICES)
        .setRequired(false)
    )
    .toJSON(),

  new SlashCommandBuilder()
    .setName('mapa')
    .setDescription('Busca as condições de um mapa específico.')
    .addStringOption((option) =>
      option
        .setName('nome')
        .setDescription('Nome do mapa (ex: Espaçoporto, Cidade Soterrada).')
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('regiao')
        .setDescription('Filtrar por uma região específica.')
        .addChoices(...REGION_CHOICES)
        .setRequired(false)
    )
    .addStringOption((option) =>
      option
        .setName('horario')
        .setDescription('Fuso horário exibido (usa o configurado no servidor se omitido).')
        .addChoices(...TIMEZONE_CHOICES)
        .setRequired(false)
    )
    .toJSON()
];