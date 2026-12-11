import {
    ActionRowBuilder, ChatInputCommandInteraction, ModalBuilder, ModalSubmitInteraction,
    PermissionFlagsBits, SlashCommandBuilder, TextInputBuilder, TextInputStyle,
} from 'discord.js';
import { prisma } from '../../database/prisma';

export const RESET_CHAT_MODAL = 'reset_chat_history_confirm';
const CONFIRMATION = 'RESET';

export const data = new SlashCommandBuilder()
    .setName('reset-chat-history')
    .setDescription('Xóa lịch sử chat AI mà ChatDVT đã lưu trong server này')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

export function canResetChatHistory(guildId: string | null, canManage: boolean) {
    return Boolean(guildId && canManage);
}

export function chatHistoryResetScope(guildId: string | null, canManage: boolean, text: string) {
    return guildId && canResetChatHistory(guildId, canManage) && text.trim() === CONFIRMATION ? { guildId } : null;
}

export async function execute(interaction: ChatInputCommandInteraction) {
    const canManage = interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false;
    if (!canResetChatHistory(interaction.guildId, canManage)) {
        await interaction.reply({ content: 'Cần quyền Quản lý máy chủ để xóa lịch sử chat.', ephemeral: true });
        return;
    }
    const confirmation = new TextInputBuilder().setCustomId('confirmation')
        .setLabel('Nhập RESET để xóa lịch sử AI đã lưu').setStyle(TextInputStyle.Short)
        .setMinLength(5).setMaxLength(5).setRequired(true);
    await interaction.showModal(new ModalBuilder().setCustomId(RESET_CHAT_MODAL).setTitle('Xóa lịch sử chat của server này?')
        .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(confirmation)));
}

export async function submitChatHistoryReset(interaction: ModalSubmitInteraction) {
    const canManage = interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false;
    const scope = chatHistoryResetScope(interaction.guildId, canManage, interaction.fields.getTextInputValue('confirmation'));
    if (!scope) {
        await interaction.reply({ content: 'Chưa xóa dữ liệu. Cần quyền Quản lý máy chủ và xác nhận đúng RESET.', ephemeral: true });
        return;
    }
    await interaction.deferReply({ ephemeral: true });
    try {
        const { count } = await prisma.chatLog.deleteMany({ where: scope });
        await interaction.editReply(`Đã xóa ${count} lượt chat AI đã lưu của server này. Cấu hình, trò chơi và tin nhắn Discord vẫn giữ nguyên.`);
    } catch {
        await interaction.editReply('Chưa xóa được lịch sử chat. Vui lòng thử lại.');
    }
}
