require('dotenv').config();
const { Client, GatewayIntentBits, Collection } = require('discord.js');
const { joinVoiceChannel, VoiceConnectionStatus } = require('@discordjs/voice');
const fs = require('node:fs');
const path = require('node:path');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

client.commands = new Collection();

// ---------- Load commands recursively ----------
const commandsPath = path.join(__dirname, 'commands');
function loadCommands(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      loadCommands(fullPath);
    } else if (entry.name.endsWith('.js')) {
      const command = require(fullPath);
      if ('data' in command && 'execute' in command) {
        client.commands.set(command.data.name, command);
        console.log(`[Command] Loaded: ${command.data.name}`);
      } else {
        console.warn(`[Command] Skipped (missing data/execute): ${fullPath}`);
      }
    }
  }
}
loadCommands(commandsPath);

// ---------- Load events recursively ----------
const eventsPath = path.join(__dirname, 'events');
function loadEvents(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      loadEvents(fullPath);
    } else if (entry.name.endsWith('.js')) {
      const event = require(fullPath);
      if (event.once) {
        client.once(event.name, (...args) => event.execute(...args));
      } else {
        client.on(event.name, (...args) => event.execute(...args));
      }
      console.log(`[Event] Loaded: ${event.name}`);
    }
  }
}
loadEvents(eventsPath);

// ---------- Voice check every 2 minutes ----------
const TARGET_CHANNEL_ID = process.env.VOICE_CHANNEL_ID;
const TARGET_GUILD_ID = process.env.GUILD_ID;

function ensureInVoice() {
  const guild = client.guilds.cache.get(TARGET_GUILD_ID);
  if (!guild) return console.log('[VoiceCheck] Guild not found');

  const channel = guild.channels.cache.get(TARGET_CHANNEL_ID);
  if (!channel) return console.log('[VoiceCheck] Channel not found');

  const existing = client.voice?.connections?.get(TARGET_GUILD_ID);
  const inTarget =
    existing &&
    existing.joinConfig.channelId === TARGET_CHANNEL_ID &&
    existing.state.status === VoiceConnectionStatus.Ready;

  if (inTarget) return;

  if (existing) {
    try { existing.destroy(); } catch {}
  }

  try {
    joinVoiceChannel({
      channelId: channel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: true,
    });
    console.log(`[VoiceCheck] Joined: ${channel.name}`);
  } catch (err) {
    console.error('[VoiceCheck] Join failed:', err.message);
  }
}

client.once('ready', () => {
  console.log(`Logged in as ${client.user.tag}`);
  ensureInVoice();
  setInterval(ensureInVoice, 2 * 60 * 1000);
});

client.login(process.env.TOKEN);