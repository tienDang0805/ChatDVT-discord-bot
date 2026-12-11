import { RESET_CHAT_MODAL, submitChatHistoryReset } from '../commands/reset-chat-history';
import { Interaction, InteractionType, ButtonInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle } from 'discord.js';
import { userIdentityService } from '../services/identity';
import { quizService } from '../services/quiz';
import { ctwService } from '../services/ctw';
import { petService } from '../services/pet';
import { expeditionService } from '../services/expedition';
import { codeChallengeService } from '../services/code-challenge';
import { wordleService } from '../services/wordle';
import { geminiService } from '../services/gemini';
import { prisma } from '../../database/prisma';
import { isCommandDisabled } from '../../config/command-flags';

export async function handleInteraction(interaction: Interaction) {
  try {
      if (interaction.isChatInputCommand()) {
          if (isCommandDisabled(interaction.commandName)) {
              await interaction.reply({
                  content: '⏸️ Tính năng này đang được tạm đóng để tinh gọn ChatDVT.',
                  ephemeral: true,
              });
              return;
          }
          const command = (interaction.client as any).commands.get(interaction.commandName);
          if (command) {
              await command.execute(interaction);
          }
          return;
      }

      if (interaction.isButton()) {
          const customId = interaction.customId;

          if ((customId.startsWith('egg_') || customId.startsWith('free_pet_')) && isCommandDisabled('pet')) {
              await interaction.reply({ content: '⏸️ Hệ thống Pet đang được tạm đóng.', ephemeral: true });
              return;
          }
          if (customId === 'expedition_next' && isCommandDisabled('expedition')) {
              await interaction.reply({ content: '⏸️ Hệ thống Viễn Chinh đang được tạm đóng.', ephemeral: true });
              return;
          }
          if (customId.startsWith('ctw_answer_') && isCommandDisabled('ctw')) {
              await interaction.reply({ content: '⏸️ Game này đang được tạm đóng.', ephemeral: true });
              return;
          }

          // --- Pet Egg Picking ---
          if (customId.startsWith('egg_pick_')) {
               const parts = customId.split('_');
               const choiceIndex = parseInt(parts[2]);
               const ownerId = parts[3];
               
               if (interaction.user.id !== ownerId) {
                   await interaction.reply({ content: "❌ Trứng này không phải phần thưởng của bạn!", ephemeral: true });
                   return;
               }

               await petService.handleEggSelection(interaction, choiceIndex);
               return;
          }

          // --- Daily Free Pet ---
          if (customId === 'free_pet_keep') {
               await petService.processDailyFreePetPick(interaction, 'keep');
               return;
          }
          if (customId === 'free_pet_drop') {
               await petService.processDailyFreePetPick(interaction, 'drop');
               return;
          }

          if (customId.startsWith('egg_replace_')) {
               const parts = customId.split('_');
               const newPetId = parseInt(parts[2]);
               const oldPetId = parseInt(parts[3]);
               const ownerId = parts[4];
               if (interaction.user.id !== ownerId) {
                   await interaction.reply({ content: "❌ Đây không phải lựa chọn của bạn!", ephemeral: true });
                   return;
               }
               await interaction.deferUpdate();

               const oldPet = await prisma.pet.findUnique({ where: { id: oldPetId } });
               if (!oldPet) {
                   await interaction.editReply({ content: "❌ Không tìm thấy sinh vật cũ.", components: [] });
                   return;
               }

               const inheritExp = oldPet.totalExpEarned || 0;
               let consumed: Record<string, number> = {};
               try { consumed = JSON.parse(oldPet.consumedItems || '{}'); } catch(e) {}

               const refundMessages: string[] = [];

               await prisma.$transaction(async (tx) => {
                   await tx.pet.delete({ where: { id: oldPetId } });

                   for (const [itemId, qty] of Object.entries(consumed)) {
                       if (qty <= 0) continue;
                       const existItem = await tx.inventoryItem.findFirst({ where: { userId: ownerId, itemId } });
                       if (existItem) {
                           await tx.inventoryItem.update({ where: { id: existItem.id }, data: { quantity: { increment: qty } } });
                       } else {
                           const ITEM_NAMES: Record<string, string> = {
                               fire_crystal: 'Khoáng Hỏa', water_crystal: 'Đá Băng',
                               earth_crystal: 'Hạt Giống Thổ', wind_crystal: 'Lông Vũ Phong'
                           };
                           await tx.inventoryItem.create({ data: { userId: ownerId, itemId, itemType: 'elemental', name: ITEM_NAMES[itemId] || itemId, quantity: qty } });
                       }
                       refundMessages.push(`📦 **${qty}x ${itemId}**`);
                   }
               });

               if (inheritExp > 0) {
                   await petService.addExpAndLevelUp(newPetId, inheritExp);
               }

               const newPet = await prisma.pet.findUnique({ where: { id: newPetId } });
               let resultMsg = `✅ Đã **thay thế** sinh vật cũ!\n\n`;
               if (inheritExp > 0) resultMsg += `📊 **Kế thừa EXP**: ${inheritExp.toLocaleString()} EXP (100%) → Pet mới Lv.**${newPet?.level || 1}**\n`;
               if (refundMessages.length > 0) resultMsg += `🔄 **Hoàn trả vật phẩm**:\n${refundMessages.join('\n')}`;
               if (inheritExp === 0 && refundMessages.length === 0) resultMsg += `Sinh vật mới đã trở thành đồng hành chính.`;

               await interaction.editReply({ content: resultMsg, components: [] });
               return;
          }

          if (customId.startsWith('egg_keep_')) {
               const parts = customId.split('_');
               const newPetId = parseInt(parts[2]);
               const ownerId = parts[3];
               if (interaction.user.id !== ownerId) {
                   await interaction.reply({ content: "❌ Đây không phải lựa chọn của bạn!", ephemeral: true });
                   return;
               }
               await interaction.deferUpdate();
               await prisma.pet.delete({ where: { id: newPetId } });
               await interaction.editReply({ content: `💎 Đã **giữ nguyên** sinh vật cũ. Sinh vật mới đã được phóng sinh.`, components: [] });
               return;
          }

          // --- Expedition Next ---
          if (customId === 'expedition_next') {
               // Update the message to loading state immediately
               await interaction.deferUpdate();
               await interaction.editReply({ 
                    content: '🏃‍♂️ **Đang tiến đến ải tiếp theo...**', 
                    embeds: [], 
                    components: [] 
               });
               
               const result = await expeditionService.fight(interaction as any);
               
               if (!result) return;
               
               const res = result as any;
               if ('content' in res && res.content) {
                    await interaction.editReply({ content: res.content as string, embeds: [], components: res.components || [] });
               } else if ('embeds' in res) {
                    await interaction.editReply({ embeds: res.embeds, components: res.components || [] });
               }
               return;
          }

          // --- Identity ---
          if (customId === 'edit_identity') {
              const modal = new ModalBuilder()
                  .setCustomId('identity_modal')
                  .setTitle('Chỉnh sửa danh tính');

              const nicknameInput = new TextInputBuilder()
                  .setCustomId('nickname_input')
                  .setLabel("Biệt danh AI gọi bạn")
                  .setStyle(TextInputStyle.Short)
                  .setRequired(false);

              const signatureInput = new TextInputBuilder()
                  .setCustomId('signature_input')
                  .setLabel("Bio / Chữ ký / Mô tả bản thân")
                  .setStyle(TextInputStyle.Paragraph)
                  .setRequired(false);

              const firstActionRow = new ActionRowBuilder<TextInputBuilder>().addComponents(nicknameInput);
              const secondActionRow = new ActionRowBuilder<TextInputBuilder>().addComponents(signatureInput);

              modal.addComponents(firstActionRow, secondActionRow);
              await interaction.showModal(modal);
              return;
          }
          if (customId === 'reset_identity') {
               await userIdentityService.handleReset(interaction);
               return;
          }

           // --- Code Challenge ---
           if (customId.startsWith('code_answer_')) {
               await interaction.deferReply({ ephemeral: true });
               const answerIdx = parseInt(customId.split('_')[2]);
               if (!interaction.guildId) return;

               const result = await codeChallengeService.submitAnswer(
                   interaction.guildId,
                   interaction.user.id,
                   interaction.user.username,
                   answerIdx
               );
               await interaction.editReply(result.message);
               return;
           }

          // --- Quiz ---
          if (customId.startsWith('quiz_answer_')) {
               await interaction.deferReply({ ephemeral: true });
               const answerIdx = parseInt(customId.split('_')[2]);
               if (!interaction.guildId) return;
               
               const result = await quizService.submitAnswer(interaction.guildId, interaction.user, interaction.message.id, answerIdx);
               await interaction.editReply(result.message);
               return;
          }

          // --- CTW ---
          if (customId.startsWith('ctw_answer_')) {
              await interaction.deferReply({ ephemeral: true });
               const answerIdx = parseInt(customId.split('_')[2]);
               if (!interaction.guildId) return;

               const result = await ctwService.submitAnswer(interaction.guildId, interaction.user.id, answerIdx, interaction.user.username);
               await interaction.editReply(result.message);
               return;
          }
      }

      if (interaction.type === InteractionType.ModalSubmit) {
          if (interaction.customId === RESET_CHAT_MODAL) {
              await submitChatHistoryReset(interaction);
              return;
          }

          if (interaction.customId === 'identity_modal') {
              await interaction.deferReply({ ephemeral: true });
              const nickname = interaction.fields.getTextInputValue('nickname_input');
              const signature = interaction.fields.getTextInputValue('signature_input');

              await userIdentityService.updateIdentity(interaction.user.id, { nickname, signature });
              await interaction.editReply("✅ Đã cập nhật danh tính thành công!");
          }

          if (interaction.customId === 'persona_setting_modal') {
              await interaction.deferReply({ ephemeral: true });
              const guildId = interaction.guildId;
              if (!guildId) {
                  await interaction.editReply("❌ Tính năng này chỉ dành cho máy chủ.");
                  return;
              }

              const personaData = {
                  identity: interaction.fields.getTextInputValue('persona_identity') || '',
                  purpose: interaction.fields.getTextInputValue('persona_purpose') || '',
                  hobbies: interaction.fields.getTextInputValue('persona_hobbies') || '',
                  personality: interaction.fields.getTextInputValue('persona_personality') || '',
                  writing_style: interaction.fields.getTextInputValue('persona_style') || ''
              };

              // Lưu vào DB theo Server Level
              let guildConfig = await prisma.guildConfig.findUnique({ where: { guildId } });
              let modules = guildConfig ? JSON.parse(guildConfig.activeModules) : {};
              modules.persona = personaData;

              await prisma.guildConfig.upsert({
                  where: { guildId },
                  update: { activeModules: JSON.stringify(modules) },
                  create: { guildId, systemPrompts: '{}', activeModules: JSON.stringify(modules) }
              });
              geminiService.invalidatePromptCache(guildId);

              await interaction.editReply("✅ **Lưu Thành Công!**\nBạn đã cập nhật tuỳ chỉnh Nhân Cách Bot cho riêng máy chủ này.\nBot sẽ áp dụng ngay vào tin nhắn tiếp theo.");
          }

          if (interaction.customId === 'quiz_setup_modal') {
              await interaction.deferReply();
              
              const numQuestions = parseInt(interaction.fields.getTextInputValue('num_questions_input'));
              const topic = interaction.fields.getTextInputValue('topic_input');
              const timeLimitInput = interaction.fields.getTextInputValue('time_limit_input');
              const timeLimit = timeLimitInput ? parseInt(timeLimitInput) : 15;
              const difficultyInput = interaction.fields.getTextInputValue('difficulty_input');
              const difficulty = difficultyInput ? difficultyInput.trim() : 'Trung bình';
              const toneInput = interaction.fields.getTextInputValue('tone_input');
              const tone = toneInput ? toneInput.trim() : 'Trung tính';

              const guildId = interaction.guildId;
              
              if (!guildId) { 
                  await interaction.editReply("❌ Lỗi: Không thể xác định Server.");
                  return;
              }

              if (isNaN(numQuestions) || numQuestions < 3 || numQuestions > 10) {
                  await interaction.editReply('❌ Số lượng câu hỏi phải là một số từ 3 đến 10.');
                  return;
              }
               
              const channel = interaction.channel;
              if (!channel?.isSendable()) {
                  await interaction.editReply('❌ Không thể gửi câu hỏi trong kênh này.');
                  return;
              }
              const res = await quizService.startQuiz(guildId, channel, interaction.user, {
                  numQuestions, topic, timeLimitSecs: timeLimit, difficulty, tone,
              });
              
              await interaction.editReply(res.message);
          }

          if (interaction.customId === 'wordle_setup_modal') {
              await interaction.deferReply();

              const numRounds = parseInt(interaction.fields.getTextInputValue('wordle_num_rounds'));
              const topic = interaction.fields.getTextInputValue('wordle_topic');
              const difficultyRaw = interaction.fields.getTextInputValue('wordle_difficulty');
              const difficulty = difficultyRaw ? difficultyRaw.trim() : 'Trung bình';
              const maxGuessesRaw = interaction.fields.getTextInputValue('wordle_max_guesses');
              const maxGuesses = maxGuessesRaw ? Math.min(10, Math.max(3, parseInt(maxGuessesRaw) || 6)) : 6;
              const toneRaw = interaction.fields.getTextInputValue('wordle_tone');
              const tone = toneRaw ? toneRaw.trim() : 'Trung tính';

              const guildId = interaction.guildId;
              if (!guildId) {
                  await interaction.editReply('❌ Lỗi: Không thể xác định Server.');
                  return;
              }

              if (isNaN(numRounds) || numRounds < 3 || numRounds > 10) {
                  await interaction.editReply('❌ Số lượng từ phải từ 3 đến 10.');
                  return;
              }

              const res = await wordleService.startGame(
                  guildId,
                  interaction.channel,
                  interaction.user.id,
                  numRounds,
                  topic,
                  difficulty,
                  maxGuesses,
                  tone
              );

              await interaction.editReply(res.message);
          }

          if (interaction.customId === 'setapikey_modal') {
              await interaction.deferReply({ ephemeral: true });
              const guildId = interaction.guildId;
              if (!guildId) {
                  await interaction.editReply("❌ Lệnh này chỉ dùng trong server.");
                  return;
              }

              const { ADMIN_ID } = await import('../../config/constants');
              if (interaction.user.id !== ADMIN_ID) {
                  await interaction.editReply("❌ Không có quyền.");
                  return;
              }

              const apiKey = interaction.fields.getTextInputValue('apikey_input').trim();

              await prisma.guildConfig.upsert({
                  where: { guildId },
                  update: { geminiApiKey: apiKey },
                  create: { guildId, systemPrompts: '{}', activeModules: '{}', geminiApiKey: apiKey }
              });
              geminiService.invalidateApiKeyCache(guildId);

              const masked = apiKey.substring(0, 8) + '••••••••' + apiKey.substring(apiKey.length - 4);
              await interaction.editReply(`✅ **API Key đã được cập nhật thành công!**\n\`${masked}\`\nKey này sẽ được sử dụng cho tất cả tính năng AI trên server này.`);
          }
      }

  } catch (error) {
      console.error("Interaction Handler Error:", error);
      if (interaction.isRepliable()) {
          await interaction.reply({ content: "❌ Có lỗi xảy ra!", ephemeral: true }).catch(() => {});
      }
  }
}
