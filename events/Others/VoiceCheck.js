const { Events } = require('discord.js');
const { joinVoiceChannel, VoiceConnectionStatus } = require('@discordjs/voice');

const TARGET_GUILD_ID = process.env.GUILD_ID;
const TARGET_CHANNEL_ID = process.env.VOICE_CHANNEL_ID;
const CHECK_INTERVAL = 2 * 60 * 1000;

function ensureInVoice(client) {
  const guild = client.guilds.cache.get(TARGET_GUILD_ID);
  if (!guild) return console.log('[VoiceCheck] Guild not found');

  const channel = guild.channels.cache.get(TARGET_CHANNEL_ID);
  if (!channel) return console.log('[VoiceCheck] Channel not found');

  const existing = client.voice?.connections?.get(TARGET_GUILD_ID);
  const isInTargetChannel =
    existing &&
    existing.joinConfig.channelId === TARGET_CHANNEL_ID &&
    existing.state.status === VoiceConnectionStatus.Ready;

  if (isInTargetChannel) return;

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

module.exports = {
  name: Events.ClientReady,
  once: true,
  execute(client) {
    console.log('[VoiceCheck] Starting 2-minute voice check loop');
    ensureInVoice(client);
    setInterval(() => ensureInVoice(client), CHECK_INTERVAL);
  },
};