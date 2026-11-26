import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, escapeMarkdown } from 'discord.js';
import { RIKI_PAGE, RikiCourse } from './schedule';

export function rikiScheduleButton() {
    return new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setLabel('Xem lịch tại Riki').setStyle(ButtonStyle.Link).setURL(RIKI_PAGE),
    );
}

export function rikiClassNotification(course: RikiCourse) {
    const [year, month, day] = course.date_open.split('-');
    const available = course.status === 0;
    const embed = new EmbedBuilder()
        .setColor(available ? 0x0F9D85 : 0xD97706)
        .setAuthor({ name: 'RIKI NIHONGO · TIẾNG NHẬT N5' })
        .setTitle(`Lớp mới · ${escapeMarkdown(course.name)}`)
        .addFields(
            { name: 'Khai giảng', value: `${day}/${month}/${year}`, inline: true },
            { name: 'Giờ học (VN)', value: escapeMarkdown(course.period_time || 'Chưa công bố'), inline: true },
            { name: 'Tình trạng', value: available ? '🟢 Còn chỗ' : '🟠 Hết chỗ', inline: true },
            { name: 'Cơ sở', value: escapeMarkdown(course.facility), inline: true },
            { name: 'Thời lượng', value: `${course.number_lesson} buổi`, inline: true },
        );
    return {
        embeds: [embed],
        components: [rikiScheduleButton()],
        allowedMentions: { parse: [] },
    };
}
