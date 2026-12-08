import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';

const REGION_CHOICES = [
  { name: 'América do Sul', value: 'brazil' },
  { name: 'América do Norte', value: 'north-america' },
  { name: 'Europa', value: 'europe' },
  { name: 'Ásia', value: 'east-asia' },
  { name: 'Oceânia', value: 'oceania' }
];

export const COMMANDS = [
  new SlashCommandBuilder()
    .setName('configurar')
    .setDescription('Define o canal do painel automático de condições dos mapas.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addChannelOption((opt) =>
      opt.setName('canal').setDescription('Canal de texto para o painel').setRequired(true)
    ),
  new SlashCommandBuilder()
    .setName('condicoes')
    .setDescription('Mostra as condições atuais dos mapas.')
    .addStringOption((opt) =>
      opt.setName('regiao').setDescription('Escolha uma região específica').addChoices(...REGION_CHOICES)
    ),
  new SlashCommandBuilder()
    .setName('mapa')
    .setDescription('Busca condições de um mapa específico.')
    .addStringOption((opt) =>
      opt.setName('nome').setDescription('Ex.: Espaçoporto, Cidade Soterrada').setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName('regiao').setDescription('Escolha uma região específica').addChoices(...REGION_CHOICES)
    )
].map((cmd) => cmd.toJSON());