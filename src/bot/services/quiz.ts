import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, type Message, type SendableChannels } from 'discord.js';
import { z } from 'zod';
import { quizHistory, type QuizEndStatus } from './quiz-history';

const questionSchema = z.object({
  question: z.string().trim().min(1),
  answers: z.array(z.string().trim().min(1)).length(4),
  correctAnswerIndex: z.number().int().min(0).max(3),
});
type QuizQuestion = z.infer<typeof questionSchema>;
type QuizChannel = Pick<SendableChannels, 'id' | 'send'> & { name?: string };
type QuizUser = { id: string; username: string };
type QuizOptions = { numQuestions: number; topic: string; timeLimitSecs: number; difficulty: string; tone: string };

type Round = {
  data: QuizQuestion;
  message: Message;
  openedAt: number;
  open: boolean;
  answered: Set<string>;
  correct: Set<string>;
};

type QuizState = {
  guildId: string;
  channel: QuizChannel;
  creator: QuizUser;
  options: QuizOptions;
  questions: QuizQuestion[];
  position: number;
  round?: Round;
  scores: Map<string, { score: number; totalTime: number }>;
  timer?: NodeJS.Timeout;
  runId?: string;
  writes: Promise<void>;
  recording: boolean;
};

async function generateQuestions({ numQuestions, topic, difficulty, tone }: QuizOptions) {
  const { geminiService } = await import('./gemini');
  return geminiService.generateJSON<QuizQuestion[]>(`Bạn là chuyên gia Quiz. Tạo ${numQuestions} câu hỏi trắc nghiệm về "${topic}".
Độ khó: ${difficulty}. Giọng văn: ${tone}.
Mỗi câu có 4 đáp án, 1 đúng.
Trả về JSON array, không markdown, theo dạng:
[{"question":"Câu hỏi?","answers":["A","B","C","D"],"correctAnswerIndex":0}]`);
}

export class QuizService {
  private readonly activeQuizzes = new Map<string, QuizState>();

  constructor(
    private readonly generate: (options: QuizOptions) => Promise<unknown> = generateQuestions,
    private readonly betweenQuestionsMs = 5000,
  ) {}

  public isQuizActive(guildId: string) {
    return this.activeQuizzes.has(guildId);
  }

  public async startQuiz(guildId: string, channel: QuizChannel, creator: QuizUser, options: QuizOptions) {
    if (this.isQuizActive(guildId)) return { success: false, message: 'Đang có quiz diễn ra!' };
    if (!Number.isInteger(options.timeLimitSecs) || options.timeLimitSecs < 1 || options.timeLimitSecs > 2_147_483) {
      return { success: false, message: 'Thời gian trả lời phải là số giây hợp lệ.' };
    }

    const state: QuizState = {
      guildId, channel, creator, options, questions: [], position: 0,
      scores: new Map(), writes: Promise.resolve(), recording: true,
    };
    this.activeQuizzes.set(guildId, state);
    try {
      await channel.send(`🧠 **Racoon Quiz** đang khởi động! Chủ đề: **${options.topic}**...`);
      const generated = await this.generate(options);
      if (!this.isCurrent(state)) return { success: false, message: 'Quiz đã được hủy.' };
      state.questions = (Array.isArray(generated) ? generated : []).flatMap(candidate => {
        const question = questionSchema.safeParse(candidate);
        return question.success ? [question.data] : [];
      }).slice(0, options.numQuestions);
      if (!state.questions.length) {
        await this.finish(state, 'interrupted');
        return { success: false, message: 'Không tạo được câu hỏi. Thử lại nhé!' };
      }

      await this.publishNext(state);
      if (!this.isCurrent(state)) return { success: false, message: 'Quiz đã được hủy.' };
      return {
        success: true,
        message: `🎉 **Racoon Quiz** về chủ đề **${options.topic}** (Độ khó: **${options.difficulty}**, Giọng văn: **${options.tone}**) với ${state.questions.length} câu hỏi đã bắt đầu! Mỗi câu có **${options.timeLimitSecs} giây** để trả lời!`,
      };
    } catch (error) {
      await this.fail(state, error);
      return { success: false, message: 'Lỗi hệ thống khi tạo quiz.' };
    }
  }

  public async cancelQuiz(guildId: string, userId: string) {
    const state = this.activeQuizzes.get(guildId);
    if (!state) return { success: false, message: 'Không có quiz nào đang chạy.' };
    if (state.creator.id !== userId) return { success: false, message: 'Bạn không phải người tạo quiz này.' };
    await this.finish(state, 'cancelled');
    return { success: true, message: 'Đã hủy quiz.' };
  }

  public async submitAnswer(guildId: string, user: QuizUser, messageId: string, answerIndex: number) {
    const state = this.activeQuizzes.get(guildId);
    const round = state?.round;
    if (!state || !round) return { success: false, message: 'Không có câu hỏi đang mở.' };
    const elapsedMs = Math.max(0, Date.now() - round.openedAt);
    if (round.message.id !== messageId || !round.open || elapsedMs >= state.options.timeLimitSecs * 1000) {
      return { success: false, message: 'Câu hỏi này đã hết hạn.' };
    }
    if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= round.data.answers.length) {
      return { success: false, message: 'Đáp án không hợp lệ.' };
    }
    if (round.answered.has(user.id)) return { success: false, message: 'Bạn đã trả lời câu này rồi!' };

    round.answered.add(user.id);
    const isCorrect = answerIndex === round.data.correctAnswerIndex;
    if (isCorrect) {
      round.correct.add(user.id);
      const score = state.scores.get(user.id) ?? { score: 0, totalTime: 0 };
      state.scores.set(user.id, { score: score.score + 1, totalTime: score.totalTime + elapsedMs });
    }
    const saved = this.record(state, () => quizHistory.answer({
      questionId: messageId, userId: user.id, username: user.username, choice: answerIndex, elapsedMs,
    }));
    await Promise.all([
      saved,
      state.channel.send(`➡️ **${user.username}** đã trả lời.`).catch(() => undefined),
    ]);
    return { success: isCorrect, message: isCorrect ? 'Chính xác!' : 'Sai rồi!' };
  }

  private isCurrent(state: QuizState) {
    return this.activeQuizzes.get(state.guildId) === state;
  }

  private record(state: QuizState, write: () => Promise<unknown>, required = false) {
    // Serialize writes per game so answers follow the published question and the final state follows both.
    state.writes = state.writes.then(async () => {
      if (state.recording) await write();
    }).catch(error => {
      if (required) state.recording = false;
      console.error('[Discord Quiz history]', state.guildId, state.runId, error);
    });
    return state.writes;
  }

  private async publishNext(state: QuizState) {
    const previous = state.round;
    state.round = undefined;
    if (previous) await previous.message.delete().catch(() => undefined);
    if (!this.isCurrent(state)) return;

    const question = state.questions[state.position];
    if (!question) {
      await this.finish(state, 'completed');
      return;
    }

    const prefix = `❓ Câu ${state.position + 1}/${state.questions.length}: `;
    const title = (prefix + question.question).slice(0, 256);
    const embed = new EmbedBuilder()
      .setTitle(title)
      .setDescription(`Chọn câu trả lời đúng:\n\n**⏱️ Thời gian: \`${state.options.timeLimitSecs}s\`**`)
      .setColor(0x0099FF)
      .setTimestamp();
    const buttons = question.answers.map((answer, index) => new ButtonBuilder()
      .setCustomId(`quiz_answer_${index}`)
      .setLabel(answer.length > 80 ? answer.slice(0, 77) + '...' : answer)
      .setStyle(ButtonStyle.Primary));
    const components = [buttons.slice(0, 2), buttons.slice(2)].map(row => new ActionRowBuilder<ButtonBuilder>().addComponents(row));
    const message = await state.channel.send({ embeds: [embed], components });
    if (!this.isCurrent(state)) {
      await this.disable(message);
      return;
    }

    const openedAt = Date.now();
    const round = { data: question, message, openedAt, open: true, answered: new Set<string>(), correct: new Set<string>() };
    state.round = round;
    const published = {
      id: message.id, position: state.position + 1, question: title.slice(prefix.length),
      options: JSON.stringify(question.answers), correctAnswerIndex: question.correctAnswerIndex,
    };
    const runId = state.runId;
    if (runId) {
      this.record(state, () => quizHistory.publish({ ...published, runId }));
    } else {
      state.runId = message.id;
      this.record(state, () => quizHistory.start({
        id: message.id, guildId: state.guildId, channelId: state.channel.id, channelName: state.channel.name,
        creatorId: state.creator.id, creatorName: state.creator.username, topic: state.options.topic,
        difficulty: state.options.difficulty, tone: state.options.tone, timeLimitSecs: state.options.timeLimitSecs,
        startedAt: new Date(openedAt), questions: { create: published },
      }), true);
    }

    state.timer = setTimeout(() => {
      void this.reveal(state, round).catch(error => this.fail(state, error));
    }, state.options.timeLimitSecs * 1000);
    await state.writes;
  }

  private async reveal(state: QuizState, round: Round) {
    if (!this.isCurrent(state) || state.round !== round) return;
    round.open = false;
    await this.disable(round.message);
    if (!this.isCurrent(state)) return;

    const { correctAnswerIndex, answers } = round.data;
    const correctUsers = [...round.correct].map(id => `- <@${id}>`).join('\n');
    const result = correctUsers ? `✅ Người trả lời đúng:\n${correctUsers}` : '❌ Không ai trả lời đúng.';
    const text = `⏰ **HẾT GIỜ!**\nĐáp án đúng: **${String.fromCharCode(65 + correctAnswerIndex)}. ${answers[correctAnswerIndex]}**\n\n${result}`;
    await state.channel.send({ embeds: [new EmbedBuilder().setTitle('Kết quả câu hỏi').setDescription(text.slice(0, 4096)).setColor(0x32CD32)] });
    if (!this.isCurrent(state)) return;
    const revealedAt = new Date();
    this.record(state, () => quizHistory.reveal(round.message.id, revealedAt));

    state.position++;
    state.timer = setTimeout(() => {
      void this.publishNext(state).catch(error => this.fail(state, error));
    }, this.betweenQuestionsMs);
  }

  private async disable(message: Message) {
    await message.edit({ components: [] }).catch(() => undefined);
  }

  private async fail(state: QuizState, error: unknown) {
    console.error('[Discord Quiz]', state.guildId, error);
    await this.finish(state, 'interrupted');
  }

  private async finish(state: QuizState, status: QuizEndStatus) {
    if (!this.isCurrent(state)) return;
    this.activeQuizzes.delete(state.guildId);
    clearTimeout(state.timer);
    if (state.round) state.round.open = false;
    const runId = state.runId;
    if (runId) {
      const endedAt = new Date();
      await this.record(state, () => quizHistory.end(runId, status, endedAt));
    }
    if (state.round) await this.disable(state.round.message);
    if (status !== 'completed') return;

    const sorted = [...state.scores.entries()].sort(([, a], [, b]) => b.score - a.score || a.totalTime - b.totalTime);
    const ranking = sorted.slice(0, 30).map(([id, score], index) =>
      `#${index + 1} <@${id}>: ${score.score} điểm (${(score.totalTime / 1000).toFixed(1)}s)`).join('\n');
    const embed = new EmbedBuilder()
      .setTitle('🏆 Racoon Quiz Đã Kết Thúc!')
      .setDescription(`Bảng điểm cuối cùng cho chủ đề **${state.options.topic}**:\n\n${ranking || 'Không có ai ghi điểm.'}`.slice(0, 4096))
      .setColor(0xFFD700);
    await state.channel.send({ embeds: [embed] });
  }
}

export const quizService = new QuizService();
